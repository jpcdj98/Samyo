(function () {
  var container = document.getElementById("cart-items");
  var status = document.getElementById("cart-message");
  var summary = document.getElementById("cart-summary");
  if (!container) return;
  if (!Samyo.requireUser()) return;

  function render(cart) {
    container.innerHTML = cart.items.map(function (item) {
      var product = item.product || {};
      var tint = /^#[\da-f]{6}$/i.test(product.colors && product.colors.tint || "") ? product.colors.tint : "#F0EAF7";
      var bottle = /^#[\da-f]{6}$/i.test(product.colors && product.colors.bottle || "") ? product.colors.bottle : "#CBB8F0";
      return '<article class="cart-item"><div class="cart-item__art" style="--tint:' + tint + ';--bottle:' + bottle + '">' +
        '<svg class="bottle" viewBox="0 0 100 150" aria-hidden="true"><use href="#bottle"/></svg></div><div><h3>' +
        Samyo.escapeHtml(product.name || "Unavailable product") + '</h3><p class="muted">' + item.sizeMl +
        ' ml · ' + (item.available ? Samyo.money(item.unitPrice) : "Unavailable") + '</p><div class="cart-item__actions">' +
        '<label class="sr-only" for="qty-' + Samyo.escapeHtml(product.slug || "unknown") + '-' + item.sizeMl + '">Quantity</label>' +
        '<input class="input input--qty" data-qty data-slug="' + Samyo.escapeHtml(product.slug || "") +
        '" data-size="' + item.sizeMl + '" id="qty-' + Samyo.escapeHtml(product.slug || "unknown") + '-' + item.sizeMl +
        '" type="number" min="1" max="10" value="' + item.qty + '">' +
        '<button class="link-button" type="button" data-remove data-slug="' + Samyo.escapeHtml(product.slug || "") +
        '" data-size="' + item.sizeMl + '">Remove</button></div>' +
        (!item.available ? '<p class="form-message form-message--error">This item is no longer available in this quantity.</p>' : "") +
        '</div><strong>' + (item.available ? Samyo.money(item.lineTotal) : "—") + '</strong></article>';
    }).join("");
    if (!cart.items.length) {
      container.innerHTML = '<p class="muted">Your cart is empty. <a href="shop.html">Browse the shop</a>.</p>';
    }
    var fee = cart.subtotal >= 1500 ? 0 : (cart.items.length ? 99 : 0);
    summary.innerHTML = '<div class="summary__row"><span>Items</span><span>' + cart.count + '</span></div>' +
      '<div class="summary__row"><span>Subtotal</span><span>' + Samyo.money(cart.subtotal) + '</span></div>' +
      '<div class="summary__row"><span>Delivery</span><span>' + (fee ? Samyo.money(fee) : "Free") + '</span></div>' +
      '<div class="summary__row summary__total"><span>Total</span><span>' + Samyo.money(cart.subtotal + fee) + '</span></div>' +
      '<a class="btn btn--block' + (!cart.items.length || cart.unavailableCount ? " disabled-link" : "") +
      '" href="checkout.html" style="margin-top:16px"' +
      (!cart.items.length || cart.unavailableCount ? ' aria-disabled="true"' : "") +
      '>Checkout</a>';
    summary.querySelector("a").addEventListener("click", function (event) {
      if (!cart.items.length || cart.unavailableCount) event.preventDefault();
    });
  }

  async function loadCart(message) {
    status.textContent = message || "Loading cart…";
    status.className = "form-message" + (message ? " form-message--error" : "");
    try {
      var result = await Samyo.request("/api/cart");
      render(result.cart);
      if (!message) status.textContent = "";
      await Samyo.updateNavigation();
    } catch (err) {
      status.textContent = err.message;
      status.className = "form-message form-message--error";
    }
  }

  container.addEventListener("change", async function (event) {
    var input = event.target.closest("[data-qty]");
    if (!input) return;
    try {
      await Samyo.request("/api/cart/items", {
        method: "PUT",
        body: { productSlug: input.dataset.slug, sizeMl: Number(input.dataset.size), qty: Number(input.value) }
      });
      await loadCart();
    } catch (err) {
      await loadCart(err.message);
    }
  });

  container.addEventListener("click", async function (event) {
    var button = event.target.closest("[data-remove]");
    if (!button) return;
    try {
      await Samyo.request("/api/cart/items/" + encodeURIComponent(button.dataset.slug) + "/" + button.dataset.size, {
        method: "DELETE"
      });
      await loadCart();
    } catch (err) {
      status.textContent = err.message;
      status.className = "form-message form-message--error";
    }
  });

  document.getElementById("clear-cart").addEventListener("click", async function () {
    try {
      await Samyo.request("/api/cart", { method: "DELETE" });
      await loadCart();
    } catch (err) {
      status.textContent = err.message;
      status.className = "form-message form-message--error";
    }
  });
  loadCart();
})();
