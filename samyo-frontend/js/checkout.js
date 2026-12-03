(function () {
  var form = document.getElementById("checkout-form");
  var summary = document.getElementById("checkout-summary");
  var message = document.getElementById("checkout-message");
  if (!form) return;
  if (!Samyo.requireUser()) return;
  var cart;

  async function loadCart() {
    try {
      var result = await Samyo.request("/api/cart");
      cart = result.cart;
      if (!cart.items.length) {
        message.textContent = "Your cart is empty. Add items before checking out.";
        message.className = "form-message form-message--error";
        form.querySelector("button[type=submit]").disabled = true;
      } else if (cart.unavailableCount) {
        message.textContent = "Remove unavailable items or update their quantities in your cart before checking out.";
        message.className = "form-message form-message--error";
        form.querySelector("button[type=submit]").disabled = true;
      }
      var fee = cart.subtotal >= 1500 ? 0 : 99;
      summary.innerHTML = cart.items.map(function (item) {
        return '<div class="summary__row"><span>' + Samyo.escapeHtml(item.product && item.product.name || "Unavailable") +
          ' · ' + item.sizeMl + ' ml × ' + item.qty + '</span><span>' +
          (item.available ? Samyo.money(item.lineTotal) : "Unavailable") + '</span></div>';
      }).join("") + '<div class="summary__row"><span>Subtotal</span><span>' + Samyo.money(cart.subtotal) +
        '</span></div><div class="summary__row"><span>Delivery</span><span>' +
        (fee ? Samyo.money(fee) : "Free") + '</span></div><div class="summary__row summary__total"><span>Total</span><span>' +
        Samyo.money(cart.subtotal + fee) + '</span></div>';
    } catch (err) {
      message.textContent = err.message;
      message.className = "form-message form-message--error";
      form.querySelector("button[type=submit]").disabled = true;
    }
  }

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (!cart || !cart.items.length || cart.unavailableCount) return;
    var button = form.querySelector("button[type=submit]");
    button.disabled = true;
    message.textContent = "";
    try {
      var result = await Samyo.request("/api/orders", {
        method: "POST",
        body: {
          shipping: {
            fullName: form.fullName.value.trim(),
            mobile: form.mobile.value.trim(),
            street: form.street.value.trim(),
            city: form.city.value.trim(),
            province: form.province.value.trim()
          },
          paymentMethod: form.payment.value
        }
      });
      var url = "confirmation.html?order=" + encodeURIComponent(result.order.orderNumber);
      if (result.warning) url += "&warning=" + encodeURIComponent(result.warning);
      location.href = url;
    } catch (err) {
      message.textContent = err.message;
      message.className = "form-message form-message--error";
      button.disabled = false;
      await loadCart();
    }
  });
  loadCart();
})();
