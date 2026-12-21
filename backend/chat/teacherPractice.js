// Curated topic practice, independent of Time Machine's mission challenge bank.
const { quizBank } = require('./missions');
const crypto = require('node:crypto');
const extra = [
 ['volatility','Which investment has higher daily price volatility?',['One that usually moves 0.1%','One that regularly swings 3%','Both necessarily have the same volatility','The one with the higher share price'],1,'Volatility measures variability of returns. Larger regular swings imply higher volatility, all else equal.'],
 ['volatility','Can a stock have high volatility while its price ends the month unchanged?',['Yes, its daily returns can fluctuate widely','No, volatility requires a net loss','No, volatility requires a net gain','Only if the company pays dividends'],0,'Volatility measures fluctuations along the way, not the net direction over a period.'],
 ['drawdown','A portfolio peaks at ₹12,000, then falls to ₹9,000. What is the drawdown?',['15%','25%','33.3%','75%'],1,'The decline is ₹3,000 divided by the ₹12,000 peak, or 25%.'],
 ['drawdown','What does maximum drawdown measure over a period?',['The largest peak-to-trough percentage decline','The highest daily gain','The typical daily price swing','The total amount deposited'],0,'Maximum drawdown describes the largest decline from a previous peak to a subsequent trough in the observed period.'],
 ['liquidity','Which asset is generally easiest to use for an immediate payment?',['A house','An unlisted share','Cash','A long-term equipment lease'],2,'Liquidity is the ability to access money or convert an asset into cash quickly without a large loss of value.'],
 ['liquidity','A thinly traded share has very few buyers. What is a possible consequence?',['Selling promptly may require a lower price','The company is guaranteed to grow','Dividends become certain','The share cannot fall'],0,'Low trading liquidity can make it harder to sell at the desired price.'],
 ['diversification','Which portfolio is more diversified across sectors?',['Five shares of the same bank','One technology stock','A mix of banking, healthcare and consumer businesses','Five funds holding only the same stock'],2,'Different sector exposures can reduce reliance on one industry, though market-wide risk remains.'],
 ['diversification','Can diversification eliminate all investment losses?',['Yes','No, market-wide risk remains','Yes, if there are two stocks','Yes, if all stocks are in the same sector'],1,'Diversification can reduce specific concentration risk but does not eliminate losses or broad-market shocks.'],
 ['opportunity cost','You choose option A instead of option B. What is the opportunity cost?',['The value of the best alternative you gave up','A mandatory brokerage charge','The total purchase price of A','A guaranteed loss'],0,'Opportunity cost describes the benefit forgone from the best alternative not selected.'],
 ['opportunity cost','You spend ₹500 on a course instead of a book. What does opportunity cost refer to?',['Only the printed price','The benefit of the book you chose not to buy','A tax refund','A guaranteed future income'],1,'The forgone benefit of the alternative is the opportunity cost.'],
 ['risk and return','Does a higher expected return guarantee a higher actual return?',['Yes, always','Only for shares','No, actual outcomes remain uncertain','Only when volatility rises'],2,'Expected returns are estimates, not guarantees; actual results can differ.'],
 ['risk and return','Two portfolios have the same past return but different volatility. What can you conclude?',['Both must have had identical price paths','One had more variable returns','Both guarantee future returns','Neither had risk'],1,'Equal period returns can occur along very different return paths.'],
 ['purchasing power','A basket cost ₹100 and now costs ₹110. What happened to the purchasing power of ₹100?',['It increased','It stayed unchanged','It decreased','It doubled'],2,'The same ₹100 now buys less of that same basket.'],
 ['purchasing power','If wages and prices both rise by the same percentage, what happens to purchasing power, all else equal?',['It is approximately unchanged','It doubles','It disappears','It necessarily increases'],0,'When nominal income and the relevant price level grow together, real purchasing power is broadly unchanged.'],
 ['concentration risk','A single stock is worth ₹75,000 in a ₹1,00,000 portfolio. What is its weight?',['7.5%','25%','75%','133%'],2,'Portfolio weight = holding value divided by total value: ₹75,000/₹1,00,000 = 75%.'],
 ['concentration risk','Which measure directly describes reliance on one stock?',['That stock’s share of portfolio value','The stock exchange opening hour','The number of trades today','The dividend payment date'],0,'A large portfolio weight means that stock has a greater effect on portfolio performance.'],
 ['sector sensitivity','Why can interest rate changes affect sectors differently?',['Businesses have different financing needs and revenue models','All sectors have identical debt','Rates affect only stock symbols','Every sector must move by the same amount'],0,'Interest rates can affect borrowing costs, demand and valuations differently across businesses.'],
 ['sector sensitivity','Which business may be particularly sensitive to a rise in aviation fuel costs?',['An airline','A software-only service firm','A bookstore','A dental clinic'],0,'Airlines consume substantial fuel; cost exposure creates sensitivity, although the price outcome is not guaranteed.'],
 ['sip','What does a systematic investment plan (SIP) describe?',['Investing at regular intervals','A guaranteed profit','A single mandatory stock purchase','A tax'],0,'A SIP is a method of investing a chosen amount at regular intervals. Returns depend on the underlying investment.'],
 ['sip','With a fixed ₹1,000 contribution, how many units are bought at ₹50 per unit?',['10','20','50','100'],1,'Units purchased = amount divided by unit price: 1,000 / 50 = 20, ignoring charges.'],
 ['pe ratio','A share price is ₹600 and annual earnings per share are ₹30. What is the P/E ratio?',['5','10','20','30'],2,'P/E = share price / earnings per share = 600 / 30 = 20.'],
 ['pe ratio','Does a lower P/E ratio alone prove a company is undervalued?',['Yes, always','No, growth and risk also matter','Yes, if it is a bank','Only on Fridays'],1,'P/E needs context, including profitability, growth, accounting and risk.'],
 ['dividend yield','Annual dividend is ₹20 and the share price is ₹500. What is dividend yield?',['2%','4%','20%','25%'],1,'Dividend yield = annual dividend per share / share price × 100 = 4%.'],
 ['dividend yield','If the share price falls and annual dividend stays unchanged, what happens to the calculated dividend yield?',['It rises','It falls','It stays constant','It becomes zero'],0,'The denominator is smaller, so the calculated yield rises. Future dividends remain uncertain.'],
 ['market capitalization','A company has 1 crore shares priced at ₹100 each. What is its market capitalization?',['₹1 crore','₹10 crore','₹100 crore','₹1,000 crore'],2,'Market capitalization equals shares outstanding multiplied by share price: ₹100 crore.'],
 ['market capitalization','Market capitalization measures what?',['Total market value of outstanding equity shares','Annual revenue','Cash in the bank','Total profit'],0,'It is the market value of a company’s outstanding equity shares, not revenue or profit.'],
 ['compounding','₹1,000 grows by 10% per year for two years, with gains retained. What is the ending value?',['₹1,100','₹1,200','₹1,210','₹2,000'],2,'The second year earns 10% on ₹1,100, making ₹1,210. This is a hypothetical example.'],
 ['compounding','What does compounding describe?',['Returns calculated only on initial capital','Returns on prior accumulated returns as well as principal','A fixed guaranteed rate','Ignoring past growth'],1,'Compounding means gains or losses affect the base on which subsequent returns are calculated.']
];
const bank = [...quizBank, ...extra];
const topics = [...new Set(bank.map(q=>q[0]))];
const aliases = {'inflation':'purchasing power','p/e':'pe ratio','p/e ratio':'pe ratio','price to earnings':'pe ratio','price to earnings ratio':'pe ratio','market cap':'market capitalization','market capitalisation':'market capitalization','dividend':'dividend yield','dividends':'dividend yield','systematic investment plan':'sip','max drawdown':'drawdown','maximum drawdown':'drawdown','annualized volatility':'volatility','annualised volatility':'volatility','portfolio concentration':'concentration risk','compound interest':'compounding'};
function normalizeTopic(value) {
 if (value == null) return '';
 if (typeof value !== 'string' || value.length > 100) return null;
 const t = value.trim().toLowerCase().replace(/[-–]/g,' ').replace(/\s+/g,' ');
 if (!t || t==='financial basics' || t==='any topic' || t==='general') return '';
 return topics.includes(t) ? t : (Object.hasOwn(aliases,t) ? aliases[t] : null);
}
function choosePractice(topic, mastery=[], previous={}) {
 if (topic === null || (topic && !topics.includes(topic))) throw Error('Unsupported practice topic');
 const pool = topic ? bank.filter(q=>q[0]===topic) : bank;
 const seen = Array.isArray(previous.seenQuestions) ? previous.seenQuestions : [];
 const recent = previous.quiz?.question;
 let choices = pool.filter(q=>!seen.includes(q[1]) && q[1]!==recent);
 let history = seen;
 if (!choices.length) {
   const reset = new Set(pool.map(q=>q[1]));
   history = seen.filter(q=>!reset.has(q));
   choices = pool.filter(q=>q[1]!==recent);
   if (!choices.length) choices=pool;
 }
 if (!topic) {
   const score = concept => {const m=mastery.find(x=>x.concept===concept);return Number(m?.attempts)>0 ? Number(m.correct)/Number(m.attempts) : .45;};
   choices = [...choices].sort((a,b)=>score(a[0])-score(b[0]));
   choices = choices.filter(q=>score(q[0])===score(choices[0][0]));
 }
 const [concept,question,options,correct,explanation] = choices[crypto.randomInt(choices.length)];
 const indices=[0,1,2,3];for(let i=3;i>0;i--){const j=crypto.randomInt(i+1);[indices[i],indices[j]]=[indices[j],indices[i]];}
 return {topic,sessionId:crypto.randomUUID(),quiz:{concept,question,options:indices.map(i=>options[i]),correct:indices.indexOf(correct),explanation,origin:'authored'},answered:false,seenQuestions:[...new Set([...history,question])].slice(-100)};
}
module.exports = {topics,normalizeTopic,choosePractice};
