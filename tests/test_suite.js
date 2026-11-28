// WanderWise System Test Suite (CLI Runner)
// Run with: npm test  or  node tests/test_suite.js
const { runSystemTests } = require('../routes/testRoutes');

console.log('\n================================================================');
console.log(' WANDERWISE SYSTEM VERIFICATION & TEST SUITE');
console.log(' Systematically assessing Functionality, Reliability, Security');
console.log('================================================================\n');

const report = runSystemTests();

report.results.forEach(tc => {
  const symbol = tc.status === 'PASSED' ? '\x1b[32m✔ PASS\x1b[0m' : '\x1b[31m✖ FAIL\x1b[0m';
  console.log(`[${tc.id}] ${symbol} | [${tc.useCase}] ${tc.description} (${tc.executionMs} ms)`);
  if (tc.error) {
    console.log(`    \x1b[31mError:\x1b[0m ${tc.error}`);
  }
});

console.log('\n----------------------------------------------------------------');
console.log(`Total Test Cases Executed: ${report.totalTests}`);
console.log(`Passed:                   \x1b[32m${report.passed}\x1b[0m`);
console.log(`Failed:                   ${report.failed > 0 ? `\x1b[31m${report.failed}\x1b[0m` : '0'}`);
console.log(`Success Rate:             \x1b[36m${report.successRate}\x1b[0m`);
console.log(`Total Execution Latency:  ${report.totalDurationMs} ms`);
console.log('================================================================\n');

if (report.failed > 0) {
  process.exit(1);
} else {
  console.log('All functional & non-functional test cases passed verification successfully!\n');
  process.exit(0);
}
