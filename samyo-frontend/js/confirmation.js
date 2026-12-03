(function () {
  var content = document.getElementById("confirmation-content");
  var message = document.getElementById("confirmation-message");
  if (!content) return;
  if (!Samyo.requireUser()) return;
  var orderNumber = new URLSearchParams(location.search).get("order");
  var warning = new URLSearchParams(location.search).get("warning");
  if (!orderNumber) {
    content.textContent = "No order was selected.";
    return;
  }
  Samyo.request("/api/orders/" + encodeURIComponent(orderNumber))
    .then(function (result) {
      var order = result.order;
      content.innerHTML = '<span class="tag tag--ok">Order placed</span><h1>Salamat!</h1><p class="muted">Order ' +
        Samyo.escapeHtml(order.orderNumber) + ' · ' + Samyo.escapeHtml(order.payment.method) +
        ' payment (' + Samyo.escapeHtml(order.payment.status) + ')</p><p>Total: <strong>' +
        Samyo.money(order.total) + '</strong></p><a class="btn" href="orders.html" style="margin-top:18px">Track order</a>';
      if (warning) {
        message.textContent = warning;
        message.className = "form-message form-message--error";
      }
    })
    .catch(function (err) {
      message.textContent = err.message;
      message.className = "form-message form-message--error";
    });
})();
