// Gross credit-event recognition and identified facility impairment measure different populations.
module.exports = function creditTotals(events, impairmentByLender) {
  const sum = amounts => Number(amounts.reduce((acc, amount) => acc + amount, 0).toFixed(4));
  const recognizedFinancialLoss = sum(events.map(event => event.recognizedLoss ?? 0));
  const identifiedLenderImpairment = sum(Object.values(impairmentByLender));
  return { lenderImpairment: recognizedFinancialLoss, recognizedFinancialLoss, identifiedLenderImpairment };
};
