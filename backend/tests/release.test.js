require('./helpers');
const test=require('node:test'); const assert=require('node:assert/strict');
const {analyzeReasoning}=require('../agents/reasoningAgent');
test('relative movement uses percentage points and separates causation',()=>{const r=analyzeReasoning({priceMovement:{changePercent:2.33},marketAnalysis:{available:true,marketChangePercent:.2},companyAnalysis:{available:true,sectorAverageChangePercent:2.07,peerCount:7}});assert.match(r.overallAssessment,/2\.13 percentage points/);assert.match(r.overallAssessment,/0\.26 percentage points/);assert.match(r.overallAssessment,/do not establish/);});
test('missing price movement is not interpreted as zero',()=>{const r=analyzeReasoning({priceMovement:{changePercent:null}});assert.equal(r.evidence.stockMovementAvailable,false);});
