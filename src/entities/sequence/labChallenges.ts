import type {LabKind} from './labCatalog';

type Challenge = {id:string; options:readonly string[]; correct:string};
/** Stable IDs and authored options; no grades, account data or remote evaluation. */
export const LAB_CHALLENGES:Partial<Record<LabKind,readonly Challenge[]>>={
  quadratic:[{id:'quadraticVertex',options:["3","1","0"],correct:'3'}],
  vector_sum:[{id:'vectorLength',options:["5","4","7"],correct:'5'}],
  linear_transform:[{id:'linearDet',options:["0","1","2"],correct:'0'}],
  derivative:[{id:'derivativeSlope',options:["3","2","4"],correct:'3'}],
  euler:[{id:'eulerEnd',options:["0","1","2"],correct:'0'}],
  riemann:[{id:'riemannMid',options:["10","8","12"],correct:'10'}],
  kinematics:[{id:'motionVelocity',options:["0","2","4"],correct:'0'}],
  harmonic:[{id:'harmonicPeriod',options:["2","1","4"],correct:'2'}],
  first_law:[{id:'energyChange',options:["400","200","0"],correct:'400'}],
  series_circuit:[{id:'seriesResistance',options:["30","10","20"],correct:'30'}],
  descriptive_stats:[{id:'statsMedian',options:["30","40","50"],correct:'30'}],
  binomial:[{id:'binomialOne',options:["50","25","100"],correct:'50'}],
  bayes:[{id:'bayesPosterior',options:["80","50","20"],correct:'80'}],
  break_even:[{id:'breakEvenUnits',options:['60','30','80'],correct:'60'}],
  market_equilibrium:[{id:'marketShortage',options:["40","20","0"],correct:'40'}],
  ideal_gas:[{id:'gasRatio',options:["50","100","200"],correct:'50'}],
  mendelian:[{id:'mendelianRecessive',options:["25","50","75"],correct:'25'}],
  population:[{id:'populationZero',options:["50","100","300"],correct:'50'}],
  bubble_sort:[
    {id:'bubbleSorted',options:['5','15','0'],correct:'5'},
    {id:'bubbleReverse',options:['5','10','15'],correct:'15'},
  ],
  search_algorithms:[
    {id:'searchLast',options:['4','8','1'],correct:'4'},
    {id:'searchMissing',options:['3','4','8'],correct:'3'},
  ],
  sort_comparison:[
    {id:'sortNearly',options:['bubble','insertion','equal'],correct:'insertion'},
    {id:'sortSwaps',options:['bubble','insertion','equal'],correct:'equal'},
  ],
};
export function labChallenges(kind:LabKind):readonly Challenge[]{
  return Object.prototype.hasOwnProperty.call(LAB_CHALLENGES,kind)?LAB_CHALLENGES[kind]??[]:[];
}
