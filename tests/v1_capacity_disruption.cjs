const assert = require("node:assert/strict");
const { runSimulation } = require("../engine/contagion_engine");
const network = [{
  id: "OPERATOR",
  financials: { "2026Q3": { revenue: 20, cash: 30, debt: 0 } },
  defaults: { revGrowth: 0, capex: 0, minCash: 0, ocfMarginBeforeFinancing: .5 }
}];
const result = runSimulation(network, [], {
  forecastQuarters: 3,
  overrides: { OPERATOR: { capacityDisruptions: {
    "2026Q4": { category: "Power shortage", revenueShareUnavailable: .25 }
  } } }
});
const first = result.timeline["2026Q4"];
const state = first.entities.OPERATOR;
assert.equal(state.scenarioCapacityRevenueLoss, 5, "25% of 20 quarterly revenue");
assert.equal(state.revenue, 15);
assert.equal(state.ocf, 7.5, "Remaining revenue multiplied by the 50% operating cash margin");
assert.equal(state.cash, 37.5);
const [event] = first.contagionLog.filter(row => row.channel === "Scenario capacity disruption");
assert.equal(event.revenueImpact, 5);
assert.equal(event.evidenceStatus, "Assumption");
assert.equal(result.timeline["2027Q1"].entities.OPERATOR.revenue, 20);
assert.equal(result.timeline["2027Q1"].entities.OPERATOR.cash, 47.5);
console.log("Independent temporary capacity loss, cash recognition and recovery fixture passed");
