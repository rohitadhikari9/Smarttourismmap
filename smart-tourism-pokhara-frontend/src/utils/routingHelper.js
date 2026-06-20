import * as turf from '@turf/turf';

/**
 * Finds the shortest path between startFeat and endFeat using the roads network dataset.
 * Uses Dijkstra's algorithm.
 */
export function findShortestPath(startFeat, endFeat, roadsData) {
  if (!startFeat || !endFeat || !roadsData || !roadsData.features) {
    return null;
  }

  const startCoord = startFeat.geometry.coordinates; // [lng, lat]
  const endCoord = endFeat.geometry.coordinates;     // [lng, lat]

  // Graph representation: adjList[nodeId] = [{ node: neighborId, weight: distance, roadName }]
  const adjList = {};
  
  // Helper to get key for coordinate
  const getCoordKey = (coord) => `${coord[0].toFixed(5)},${coord[1].toFixed(5)}`;
  
  // Helper to add edge
  const addEdge = (p1, p2, roadName) => {
    const key1 = getCoordKey(p1);
    const key2 = getCoordKey(p2);
    const dist = turf.distance(turf.point(p1), turf.point(p2), { units: 'kilometers' });

    if (!adjList[key1]) adjList[key1] = [];
    if (!adjList[key2]) adjList[key2] = [];

    // Avoid duplicate edges
    if (!adjList[key1].some(e => e.node === key2)) {
      adjList[key1].push({ node: key2, weight: dist, coord: p2, roadName });
    }
    if (!adjList[key2].some(e => e.node === key1)) {
      adjList[key2].push({ node: key1, weight: dist, coord: p1, roadName });
    }
  };

  // Build the graph from all road features
  roadsData.features.forEach(road => {
    if (!road.geometry || road.geometry.type !== 'LineString') return;
    const coords = road.geometry.coordinates;
    const name = road.properties.name || 'Unnamed Road';
    for (let i = 0; i < coords.length - 1; i++) {
      addEdge(coords[i], coords[i + 1], name);
    }
  });

  // Find the closest road node to the start and end coordinate
  let startClosestNode = null;
  let startMinDist = Infinity;
  let endClosestNode = null;
  let endMinDist = Infinity;

  const allNodeKeys = Object.keys(adjList);
  if (allNodeKeys.length === 0) return null;

  allNodeKeys.forEach(key => {
    const parts = key.split(',').map(Number);
    const nodeCoord = [parts[0], parts[1]];

    const distToStart = turf.distance(turf.point(startCoord), turf.point(nodeCoord), { units: 'kilometers' });
    if (distToStart < startMinDist) {
      startMinDist = distToStart;
      startClosestNode = key;
    }

    const distToEnd = turf.distance(turf.point(endCoord), turf.point(nodeCoord), { units: 'kilometers' });
    if (distToEnd < endMinDist) {
      endMinDist = distToEnd;
      endClosestNode = key;
    }
  });

  // Dijkstra Algorithm
  const distances = {};
  const previous = {};
  const edgeUsed = {};
  const pq = [];

  allNodeKeys.forEach(key => {
    distances[key] = Infinity;
    previous[key] = null;
  });

  distances[startClosestNode] = 0;
  pq.push({ node: startClosestNode, dist: 0 });

  while (pq.length > 0) {
    pq.sort((a, b) => a.dist - b.dist);
    const { node: currNode, dist: currDist } = pq.shift();

    if (currDist > distances[currNode]) continue;
    if (currNode === endClosestNode) break;

    const neighbors = adjList[currNode] || [];
    for (const neighbor of neighbors) {
      const nextNode = neighbor.node;
      const weight = neighbor.weight;
      const newDist = currDist + weight;

      if (newDist < distances[nextNode]) {
        distances[nextNode] = newDist;
        previous[nextNode] = currNode;
        edgeUsed[nextNode] = neighbor;
        pq.push({ node: nextNode, dist: newDist });
      }
    }
  }

  // Reconstruct path
  if (distances[endClosestNode] === Infinity) {
    return null;
  }

  const pathCoords = [];
  const roadNamesUsed = new Set();
  let current = endClosestNode;

  while (current !== null) {
    const parts = current.split(',').map(Number);
    pathCoords.unshift([parts[0], parts[1]]);
    
    const prev = previous[current];
    if (prev !== null && edgeUsed[current]) {
      roadNamesUsed.add(edgeUsed[current].roadName);
    }
    current = prev;
  }

  // Connect start feature coordinate to closest node
  if (startMinDist > 0.001) {
    pathCoords.unshift(startCoord);
  }
  // Connect end feature coordinate to closest node
  if (endMinDist > 0.001) {
    pathCoords.push(endCoord);
  }

  const totalDistance = startMinDist + distances[endClosestNode] + endMinDist;

  return {
    path: pathCoords,
    distanceKm: totalDistance,
    roads: Array.from(roadNamesUsed)
  };
}

/**
 * Queries OpenRouteService to calculate a real-world route using driving-car.
 */
export async function findShortestPathORS(startFeat, endFeat) {
  if (!startFeat || !endFeat) return null;

  const startCoord = startFeat.geometry.coordinates; // [lng, lat]
  const endCoord = endFeat.geometry.coordinates;     // [lng, lat]
  
  const apiKey = "eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6IjJlMDFlYjc3ZjZmMTRkMTdhNTg5ZDZlMDM0YmU1MGM0IiwiaCI6Im11cm11cjY0In0=";
  const url = `https://api.openrouteservice.org/v2/directions/driving-car?api_key=${apiKey}&start=${startCoord[0]},${startCoord[1]}&end=${endCoord[0]},${endCoord[1]}`;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`OpenRouteService error: ${response.status} ${response.statusText}`);
    }
    const data = await response.json();
    if (!data.features || data.features.length === 0) {
      throw new Error("No route found in OpenRouteService response");
    }

    const routeFeature = data.features[0];
    const coordinates = routeFeature.geometry.coordinates; // [[lng, lat], ...]
    const distanceMeters = routeFeature.properties.summary.distance;
    const durationSeconds = routeFeature.properties.summary.duration;

    // Collect names of road segments if available in step instructions
    const roadNames = new Set();
    if (routeFeature.properties.segments && routeFeature.properties.segments[0].steps) {
      routeFeature.properties.segments[0].steps.forEach(step => {
        if (step.name && step.name !== "-" && step.name !== "null") {
          roadNames.add(step.name);
        }
      });
    }

    return {
      path: coordinates,
      distanceKm: distanceMeters / 1000,
      durationMin: durationSeconds / 60,
      roads: Array.from(roadNames),
      isRealRoute: true
    };
  } catch (err) {
    console.warn("OpenRouteService API call failed, falling back to local Dijkstra:", err);
    return null;
  }
}
