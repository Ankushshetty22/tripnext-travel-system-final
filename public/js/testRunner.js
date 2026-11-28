// Live Interactive System Assessment & Test Runner Controller
const TestRunnerController = {
  lastReport: null,

  init() {
    this.bindEvents();
  },

  bindEvents() {
    const runBtn = document.getElementById('btn-run-all-tests');
    if (runBtn) {
      runBtn.addEventListener('click', async () => {
        await this.executeLiveTests();
      });
    }
  },

  async executeLiveTests() {
    const runBtn = document.getElementById('btn-run-all-tests');
    const container = document.getElementById('test-results-tbody');
    const statusBox = document.getElementById('test-summary-status');

    try {
      if (runBtn) {
        runBtn.disabled = true;
        runBtn.innerHTML = '⏳ Executing Automated Test Suite...';
      }

      App.setLoading(true);
      const res = await API.runSystemTests();
      const report = res.report;
      this.lastReport = report;

      // Update Summary Cards
      document.getElementById('tst-total').textContent = report.totalTests;
      document.getElementById('tst-passed').textContent = report.passed;
      document.getElementById('tst-failed').textContent = report.failed;
      document.getElementById('tst-rate').textContent = report.successRate;
      document.getElementById('tst-latency').textContent = `${report.totalDurationMs} ms`;

      if (statusBox) {
        statusBox.style.display = 'block';
        if (report.failed === 0) {
          statusBox.className = 'alert alert-success';
          statusBox.innerHTML = `✔ <strong>All ${report.totalTests} System Test Cases Passed!</strong> Execution Latency: ${report.totalDurationMs}ms. All functional and non-functional specifications verified.`;
        } else {
          statusBox.className = 'alert alert-danger';
          statusBox.innerHTML = `✖ <strong>${report.failed} Test Case(s) Failed.</strong> Review error logs below.`;
        }
      }

      // Render Test Case Rows
      if (container) {
        let html = '';
        report.results.forEach(tc => {
          const isPass = tc.status === 'PASSED';
          html += `
            <tr>
              <td><strong>${tc.id}</strong></td>
              <td><span class="badge badge-primary">${tc.useCase}</span></td>
              <td>${tc.description}</td>
              <td>
                <span class="badge ${isPass ? 'badge-success' : 'badge-danger'}">
                  ${isPass ? '✔ PASSED' : '✖ FAILED'}
                </span>
              </td>
              <td><code>${tc.executionMs} ms</code></td>
              <td>
                ${tc.error ? `<span style="color:var(--danger);font-size:0.8rem;">${tc.error}</span>` : '<span style="color:var(--success);font-size:0.8rem;">Assertion Verified</span>'}
              </td>
            </tr>
          `;
        });
        container.innerHTML = html;
      }

      App.showToast(`Automated Test Suite Complete: ${report.passed}/${report.totalTests} Passed!`, 'success');
    } catch (err) {
      App.showToast('Test execution failed: ' + err.message, 'error');
    } finally {
      if (runBtn) {
        runBtn.disabled = false;
        runBtn.innerHTML = '⚡ Re-Run System Verification Suite';
      }
      App.setLoading(false);
    }
  }
};
