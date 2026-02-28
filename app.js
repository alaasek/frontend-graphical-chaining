// --- données factices pour demo ---
const rules = [
  {id:"R0", p:["A","B"], c:["F"]},
  {id:"R1", p:["F","H"], c:["I"]},
  {id:"R2", p:["D","H","G"], c:["A"]},
  {id:"R3", p:["O","G"], c:["H"]},
  {id:"R4", p:["E","H"], c:["B"]},
  {id:"R5", p:["G","A"], c:["B"]},
  {id:"R6", p:["G","H"], c:["P"]},
  {id:"R7", p:["G","H"], c:["O"]},
  {id:"R8", p:["D","O","G"], c:["J"]}
];

const initialFacts = ["D","O","G"];

const svg = d3.select("#graph-container")
    .append("svg")
    .attr("width", window.innerWidth)
    .attr("height", window.innerHeight - 60)
    .call(d3.zoom().on("zoom", e => svg.attr("transform", e.transform)))
    .append("g");

// --- fonctions chainage simplifié ---
function forwardChain(goal) {
    let knownFacts = [...initialFacts];
    let nodes = [{id:"Facts", label:"Facts: "+knownFacts.join(",")}];
    let edges = [];

    let previousNodes = ["Facts"];

    let newFact = true;
    while(newFact) {
        newFact = false;
        rules.forEach(r => {
            if(r.p.every(f => knownFacts.includes(f))) {
                nodes.push({id:r.id, label:`${r.id} ${r.p} -> ${r.c}`});
                previousNodes.forEach(prev => edges.push({source:prev, target:r.id}));
                r.c.forEach(c => {
                    if(!knownFacts.includes(c)) {
                        knownFacts.push(c);
                        newFact = true;
                    }
                });
                previousNodes = [r.id];
            }
        });
    }

    nodes.push({id:"Goal", label:"Goal: "+goal});
    previousNodes.forEach(prev => edges.push({source:prev, target:"Goal"}));

    drawGraph(nodes, edges);
}

// --- dessin du graphe ---
function drawGraph(rawNodes, rawLinks) {

    // 🔹 Sécurité : vérifie les données
    if (!rawNodes || !rawLinks) {
        console.error("Nodes or links undefined:", rawNodes, rawLinks);
        alert("Graph data is invalid (nodes/links missing)");
        return;
    }

    // 🔹 Normalisation JS : convertit Maps Java en objets JS purs
    const nodes = rawNodes.map(n => ({ id: n.id, label: n.label }));
    const links = rawLinks.map(l => ({ source: l.source, target: l.target }));

    // 🔹 Efface le SVG existant
    svg.selectAll("*").remove();

    // 🔹 Simulation D3
    const simulation = d3.forceSimulation(nodes)
        .force("link", d3.forceLink(links).id(d => d.id).distance(150))
        .force("charge", d3.forceManyBody().strength(-500))
        .force("center", d3.forceCenter(window.innerWidth/2, (window.innerHeight-60)/2));

    // 🔹 Liens
    const link = svg.append("g")
        .attr("stroke", "#999")
        .attr("stroke-opacity", 0.6)
        .selectAll("line")
        .data(links)
        .join("line")
        .attr("stroke-width", 2);

    // 🔹 Nœuds (cercles)
    const node = svg.append("g")
        .selectAll("circle")
        .data(nodes)
        .join("circle")
        .attr("r", 30)
        .attr("fill", d => d.id === "Goal" ? "#FF6B6B" : d.id.startsWith("R") ? "#FFBC42" : "#A3D2CA")
        .call(d3.drag()
            .on("start", (event,d) => {
                if(!event.active) simulation.alphaTarget(0.3).restart();
                d.fx = d.x; d.fy = d.y;
            })
            .on("drag", (event,d) => {
                d.fx = event.x; d.fy = event.y;
            })
            .on("end", (event,d) => {
                if(!event.active) simulation.alphaTarget(0);
                d.fx = null; d.fy = null;
            })
        );

    // 🔹 Labels visibles
    const labels = svg.append("g")
        .selectAll("text")
        .data(nodes)
        .join("text")
        .text(d => d.label)
        .attr("text-anchor", "middle")
        .attr("dy", 5)
        .attr("pointer-events", "none")
        .attr("font-size", 12)
        .attr("fill", "#333");

    // 🔹 Tooltip (au survol)
    node.append("title").text(d => d.label);

    // 🔹 Tick : met à jour positions
    simulation.on("tick", () => {
        link
            .attr("x1", d => d.source.x)
            .attr("y1", d => d.source.y)
            .attr("x2", d => d.target.x)
            .attr("y2", d => d.target.y);

        node
            .attr("cx", d => d.x)
            .attr("cy", d => d.y);

        labels
            .attr("x", d => d.x)
            .attr("y", d => d.y);
    });
}
async function drawBackwardGraph(goal) {
    let knownFacts = [...initialFacts];
    let nodes = [{ id: "Goal", label: "Goal: " + goal }];
    let links = [];

    // Fonction recursive pour construire le graphe backward
    function visitGoal(currentGoal, fromNode) {
        // Si le fait est déjà connu, on le connecte directement
        if (knownFacts.includes(currentGoal)) {
            const factId = "Fact-" + currentGoal;
            if (!nodes.some(n => n.id === factId)) {
                nodes.push({ id: factId, label: currentGoal });
            }
            links.push({ source: factId, target: fromNode });
            return;
        }

        // Cherche les règles qui produisent ce goal
        rules.forEach(r => {
            if (r.c.includes(currentGoal)) {
                const ruleId = r.id;
                if (!nodes.some(n => n.id === ruleId)) {
                    nodes.push({ id: ruleId, label: `${ruleId} ${r.p} -> ${r.c}` });
                }
                links.push({ source: ruleId, target: fromNode });

                // Pour chaque prémisse, on descend récursivement
                r.p.forEach(p => visitGoal(p, ruleId));

                // Marque les conclusions comme connues
                r.c.forEach(c => {
                    if (!knownFacts.includes(c)) knownFacts.push(c);
                });
            }
        });
    }

    visitGoal(goal, "Goal"); // commence du goal

    // Pour chaque fait initial qui n'est pas connecté, ajoute un nœud
    knownFacts.forEach(f => {
        const factId = "Fact-" + f;
        if (!nodes.some(n => n.id === factId)) {
            nodes.push({ id: factId, label: f });
        }
    });

    // Dessine le graphe backward
    drawGraph(nodes, links);
}
//button for forward chaining
document.getElementById("forward").addEventListener("click", async () => {
    const goal = document.getElementById("goal").value || "P";

    try {
        const response = await fetch("/api/forward", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                goal: goal,
                facts: ["D","O","G"]
            })
        });

        const graph = await response.json();
        console.log("FULL API response:", graph);

        // 🔥 FIX CRITIQUE : sécuriser les tableaux
        const nodes = graph?.nodes || [];
        const links = graph?.links || [];

        console.log("Nodes:", nodes);
        console.log("Links:", links);

        if (nodes.length === 0) {
            console.warn("Empty nodes from backend → fallback local engine");
            forwardChain(goal);
            return;
        }

        drawGraph(nodes, links);

    } catch (error) {
        console.error("Fetch error:", error);
        forwardChain(goal); // fallback
    }
});
//button for backward chaining
document.getElementById("backward").addEventListener("click", () => {
    const goal = document.getElementById("goal").value;
    drawBackwardGraph(goal);
});