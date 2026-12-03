(function () {
  var list = document.getElementById("orders-list");
  var message = document.getElementById("orders-message");
  if (!list || !Samyo.requireUser()) return;

  Samyo.request("/api/orders")
    .then(function (result) {
      list.innerHTML = result.orders.map(function (order) {
        var steps = ["placed", "preparing", "shipped", "delivered"];
        var current = steps.indexOf(order.status);
        var stepMarkup = steps.map(function (step, index) {
          return '<li class="' + (index <= current ? "is-done" : "") + '">' +
            step.charAt(0).toUpperCase() + step.slice(1) + '</li>';
        }).join("");
        var items = order.items.map(function (item) {
          return Samyo.escapeHtml(item.name) + " " + item.sizeMl + " ml × " + item.qty;
        }).join(", ");
        return '<article class="order-card"><div class="order-card__top"><div><h3>' +
          Samyo.escapeHtml(order.orderNumber) + '</h3><p class="muted">' + items +
          '</p></div><div><span class="tag">' + Samyo.escapeHtml(order.status) +
          '</span> <strong>' + Samyo.money(order.total) + '</strong></div></div>' +
          '<p class="muted">Payment: ' + Samyo.escapeHtml(order.payment.method) + ' · ' +
          Samyo.escapeHtml(order.payment.status) + '</p><ol class="steps">' + stepMarkup + '</ol></article>';
      }).join("");
      if (!result.orders.length) list.innerHTML = '<p class="muted">You haven’t placed an order yet. <a href="shop.html">Start shopping</a>.</p>';
    })
    .catch(function (err) {
      message.textContent = err.message;
      message.className = "form-message form-message--error";
    });
})();
