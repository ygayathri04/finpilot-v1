// Authored fictional educational stories, not a replay of actual securities.
const m=(title,era,assets,lesson,chapters,moves)=>({title,era,assets:[...assets,'Cash'],lesson,chapters:chapters.map(([headline,story],i)=>({headline,story,base:moves[i]}))});
const scenarios=[
m('The lockdown shock','2020-inspired',['Digital services','Travel & hospitality','Healthcare'],'Diversification',[
 ['A strange new virus','Reports of an outbreak spread. Travel bookings soften while businesses prepare to work remotely. Protect capital without knowing how long the disruption will last.'],
 ['The city goes quiet','Restrictions disrupt customer-facing businesses. Hospitals and remote-work providers face very different demand. Decide which exposures you can afford.'],
 ['Life moves online','Businesses adapt to digital sales and remote work. Some sectors recover earlier than others.'],
 ['The reopening','Restrictions ease in this fictional economy. Previously battered sectors may rebound; cash cannot participate in that rebound.']
],[[-8,-12,-5],[-3,-25,6],[15,8,6],[8,20,9]]),
m('The cash crisis','2016-inspired',['Digital payments','Banks','Cash-led retail'],'Liquidity',[
 ['The announcement','A sudden currency withdrawal means many shoppers cannot pay in cash. What happens to businesses that rely on cash transactions?'],
 ['Queues at the bank','Households reassess purchases while payment systems struggle to meet demand.'],
 ['The digital shift','Merchants adopt digital payments. Some businesses adapt more quickly than others.'],
 ['Normalisation','Cash circulation improves and customer spending begins to stabilise.']
],[[-3,-6,-12],[4,-8,-10],[15,5,3],[5,8,9]]),
m('Election night','Election-inspired',['Infrastructure','Banks','Consumer goods'],'Volatility',[
 ['Campaign promises','Investors debate policy changes. Expectations drive prices before any results are known.'],
 ['An unexpected result','The outcome differs from expectations. Traders reassess policies and risk.'],
 ['A new policy outlook','Coalition statements clarify some priorities, but execution remains uncertain.'],
 ['Markets find their footing','Businesses adjust plans; uncertainty slowly fades.']
],[[5,8,3],[-12,-20,-7],[7,11,4],[3,5,6]]),
m('Inflation monster','Fictional economy',['Consumer brands','Banks','Gold-linked fund'],'Purchasing power',[
 ['Prices creep up','Your normal shopping basket costs more. Companies may raise prices, but shoppers can buy less.'],
 ['Rates rise','The central bank tightens financial conditions. Borrowing becomes more expensive.'],
 ['Margin pressure','Companies face higher costs; those with pricing power may cope differently.'],
 ['Cooling inflation','Price growth slows. Investors reconsider growth and defensive assets.']
],[[-5,2,5],[-8,-6,3],[-4,4,5],[8,7,-3]]),
m('IPO fever','Fictional listing',['New listing','Established firms','Broad market'],'Risk and return',[
 ['Everyone wants in','An exciting new firm announces its listing. Social chatter is high, but future profits are uncertain.'],
 ['Opening bell','Demand sends the new shares sharply in one direction. Hype is not proof of value.'],
 ['Reality check','The first earnings release arrives. Investors compare expectations with business performance.'],
 ['The long game','The market settles on a new assessment of risk and growth.']
],[[12,3,4],[18,2,3],[-24,4,-3],[8,5,5]]),
m('The blue-screen day','2024 outage-inspired',['IT services','Airlines','Cybersecurity'],'Concentration risk',[
 ['Systems go dark','A widespread fictional software disruption interrupts offices and transportation.'],
 ['Businesses scramble','Airlines and IT teams work to restore operations. Some lose revenue while recovery services face demand.'],
 ['The recovery effort','Services return gradually. Investors assess the cost of incident response.'],
 ['Trust and resilience','Businesses invest in better continuity planning. The market re-evaluates their prospects.']
],[[-8,-10,3],[-12,-8,6],[9,7,5],[6,5,8]]),
m('The chip shock','AI selloff-inspired',['AI chipmakers','Software','Broad market'],'Drawdown',[
 ['A challenger arrives','A new approach to AI makes investors question how much computing hardware the future will require.'],
 ['Expectations reset','High valuations are vulnerable to a change in expected earnings. Chip stocks face an abrupt fictional selloff.'],
 ['A second look','Investors reassess which companies may benefit from cheaper AI.'],
 ['A new equilibrium','The debate continues; some valuations recover while others lag.']
],[[3,4,2],[-24,-8,-5],[-4,12,3],[14,6,5]]),
m('The AI gold rush','Fictional technology boom',['Chipmakers','Cloud services','Utilities'],'Opportunity cost',[
 ['A breakthrough','A new AI product attracts extraordinary demand. Chip and cloud firms see new orders.'],
 ['Building capacity','Data centres demand electricity and capital. Expectations become increasingly optimistic.'],
 ['Costs catch up','Investors question whether revenue will justify the spending.'],
 ['From hype to earnings','The market shifts attention toward sustainable cash generation.']
],[[15,10,4],[18,12,7],[-18,-8,-3],[7,9,5]]),
m('Black gold','Fictional oil shock',['Oil producers','Airlines','Consumer goods'],'Sector sensitivity',[
 ['A supply squeeze','Oil supply tightens in a fictional commodity market. Energy prices climb.'],
 ['Fuel bills soar','Transport companies face higher costs; producers may benefit from higher prices.'],
 ['Demand responds','Businesses cut spending and producers prepare more supply.'],
 ['Supply stabilises','Energy prices ease and fuel-intensive companies can recover.']
],[[12,-7,-3],[14,-13,-6],[-5,4,-2],[-12,15,7]]),
m('Tension in the Gulf','Hypothetical US–Iran tensions',['Energy firms','Transport','Defensive goods'],'Diversification',[
 ['Uncertainty spreads','A hypothetical escalation of geopolitical tensions raises concerns over global trade and energy supplies.'],
 ['Trade disruption fears','Insurers and fuel purchasers factor uncertainty into costs. Market responses differ by business.'],
 ['Diplomatic signals','Negotiations create cautious optimism; outcomes remain uncertain.'],
 ['Risk repricing','Investors respond to new information. The fictional market moves as expectations adjust.']
],[[9,-7,3],[13,-14,2],[-7,9,2],[-6,8,3]]),
m('The credit freeze','2008-inspired',['Financial firms','Property firms','Staples'],'Liquidity',[
 ['Credit gets tight','Lenders become cautious. Companies that depend on loans face refinancing pressure.'],
 ['Confidence collapses','Investors reduce exposure to risk in a fictional financial crisis. Even strong businesses can fall.'],
 ['Stabilisation attempts','Policy support and new funding help some firms regain access to credit.'],
 ['A fragile recovery','Earnings expectations improve, but the recovery is uneven.']
],[[-8,-10,-3],[-25,-22,-9],[9,5,4],[13,12,6]]),
m('The mystery portal','Unknown fictional economy',['Growth firms','Cyclical firms','Defensive firms'],'Risk and return',[
 ['Signals from the future','A mysterious change in demand is underway. You only know that growth and defensive firms face different conditions.'],
 ['A surprise lands','Economic data surprises investors. Remember that a plausible story does not guarantee a return.'],
 ['The puzzle unfolds','Businesses adapt at different speeds. Review how your choices affected the portfolio.'],
 ['The final twist','Prices settle after another unexpected development. Compare your approach with simply holding your starting mix.']
],[[6,-5,2],[-16,12,-4],[12,-10,7],[-7,14,2]])
];
const quizBank=[
 ['drawdown','Your virtual portfolio falls from ₹10,000 to ₹8,000. What is the drawdown from that peak?',['20%','2%','80%','25%'],0,'Drawdown = peak-to-trough decline divided by the peak: ₹2,000 / ₹10,000 = 20%.'],
 ['liquidity','What is the main advantage of keeping some cash during a volatile round?',['It guarantees a profit','It can be used without selling other assets','It makes every stock rise','It removes inflation'],1,'Cash is readily available for new opportunities and does not need to be sold in a falling market; it still has inflation and opportunity costs.'],
 ['diversification','Why spread an allocation across different kinds of businesses?',['It guarantees no losses','It doubles all profits','It reduces dependence on a single business or sector','It eliminates market risk'],2,'Diversification can reduce concentration risk, but many assets can still fall together.'],
 ['volatility','What does high price volatility describe?',['Guaranteed higher profit','Large or frequent price swings','A company has no debt','An investment has no risk'],1,'Volatility describes how much prices fluctuate, not the direction or guarantee of returns.'],
 ['opportunity cost','You hold cash while stocks rise. What trade-off does this illustrate?',['Cash always loses nominal value','The stock return you did not participate in','A guaranteed tax penalty','An illegal trade'],1,'Opportunity cost is the benefit forgone by choosing one alternative over another.'],
 ['risk and return','A share gained 30% in a fictional round. Does that mean it will gain again?',['Yes, always','Only if it is popular','No; past gains do not guarantee future returns','Yes, if everyone buys'],2,'Future returns are uncertain. Evaluate risk and evidence instead of extrapolating one result.'],
 ['purchasing power','If your cash stays at ₹100 but prices rise, what happens to its purchasing power?',['It buys less','It buys more','It doubles','It cannot change'],0,'Inflation means the same nominal cash buys fewer goods and services.'],
 ['concentration risk','What happens if 90% of your portfolio depends on a single sector?',['It is automatically safer','Its outcome depends heavily on that sector','It cannot lose value','It is fully diversified'],1,'Concentration magnifies exposure to one sector’s specific risks.'],
 ['sector sensitivity','Why might rising oil prices affect an airline and an oil producer differently?',['All prices must move together','Airlines consume fuel while producers sell oil','Airlines sell crude oil','Oil does not affect costs'],1,'The same external event can affect companies differently because their costs and revenues differ.']
];
module.exports={scenarios,quizBank};
