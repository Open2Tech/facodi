export type AppliedSimulatorKind = 'bayes' | 'series_circuit' | 'first_law' | 'descriptive_stats' | 'ideal_gas' | 'market_equilibrium' | 'break_even';

export function parseAppliedSimulator(value: unknown): AppliedSimulatorKind | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const data = value as Record<string, unknown>;
  return data.version === 1 && (data.kind === 'bayes' || data.kind === 'series_circuit' || data.kind === 'first_law' || data.kind === 'descriptive_stats' || data.kind === 'ideal_gas' || data.kind === 'market_equilibrium' || data.kind === 'break_even') ? data.kind : null;
}

/** Abstract events with a discrete percentage-point input domain. */
export function conditionalProbability(prior: number, givenA: number, givenNotA: number) {
  if (![prior,givenA,givenNotA].every(v=>Number.isInteger(v) && v>=0 && v<=100)) return null;
  const both = prior*givenA/10000;
  const other = (100-prior)*givenNotA/10000;
  const total = both+other;
  return {both,other,total,posterior:total===0?null:both/total};
}

/** Ideal DC source and two positive, ohmic resistances in series. */
export function seriesCircuit(voltage: number, r1: number, r2: number) {
  if (![voltage,r1,r2].every(Number.isFinite) || voltage<0 || r1<=0 || r2<=0) return null;
  const resistance=r1+r2, current=voltage/resistance;
  return {resistance,current,v1:current*r1,v2:current*r2,power:voltage*current};
}

/** Closed system; Q is heat entering and W is work performed by the system, in joules. */
export function firstLaw(heat: number, work: number) {
  if (![heat,work].every(v=>Number.isFinite(v) && Math.abs(v)<=1000)) return null;
  return {heat,work,deltaU:heat-work};
}

/** Complete finite dataset of five observations; population, not sample, dispersion. */
export function descriptiveStats(values: readonly number[]) {
  if (values.length!==5 || !values.every(v=>Number.isFinite(v) && v>=0 && v<=100)) return null;
  const sorted=[...values].sort((a,b)=>a-b);
  const mean=sorted.reduce((sum,v)=>sum+v,0)/sorted.length;
  const variance=sorted.reduce((sum,v)=>sum+(v-mean)**2,0)/sorted.length;
  return {sorted,mean,median:sorted[2],range:sorted[4]-sorted[0],variance,standardDeviation:Math.sqrt(variance)};
}

export const IDEAL_GAS_R = 8.314462618; // kPa·L/(mol·K) = J/(mol·K)

/** Ideal equilibrium gas, absolute temperature in K, volume in L, amount in mol. */
export function idealGas(amount: number, temperature: number, volume: number) {
  if (![amount,temperature,volume].every(Number.isFinite) || amount<0.5 || amount>3 || temperature<250 || temperature>600 || volume<5 || volume>50) return null;
  return {pressure:amount*IDEAL_GAS_R*temperature/volume};
}

/** Illustrative competitive market: Qd=max(0,a-P), Qs=max(0,P-b). */
export function marketEquilibrium(demandIntercept: number, supplyIntercept: number, price: number) {
  if (![demandIntercept,supplyIntercept,price].every(Number.isFinite) || demandIntercept<60 || demandIntercept>120 || supplyIntercept<0 || supplyIntercept>40 || price<0 || price>120) return null;
  const equilibriumPrice=(demandIntercept+supplyIntercept)/2;
  const equilibriumQuantity=(demandIntercept-supplyIntercept)/2;
  const demand=Math.max(0,demandIntercept-price);
  const supply=Math.max(0,price-supplyIntercept);
  return {equilibriumPrice,equilibriumQuantity,demand,supply,excessDemand:demand-supply};
}

/** Single-product cost-volume-profit model with positive fixed costs and whole currency units. */
export function breakEven(fixed:number,price:number,variable:number,quantity:number) {
  if(![fixed,price,variable,quantity].every(Number.isInteger)||fixed<100||fixed>2000||price<5||price>50||variable<0||variable>50||quantity<0||quantity>200)return null;
  const contribution=price-variable;
  const revenue=price*quantity, totalCost=fixed+variable*quantity;
  const threshold=contribution>0?fixed/contribution:null;
  return {contribution,revenue,totalCost,profit:revenue-totalCost,threshold,minimumUnits:threshold===null?null:Math.ceil(threshold)};
}
