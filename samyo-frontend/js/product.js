(function () {
  var root = document.getElementById("product-detail");
  var message = document.getElementById("product-message");
  if (!root) return;
  var slug = new URLSearchParams(location.search).get("id");
  if (!slug) {
    message.textContent = "Choose a product from the shop.";
    return;
  }

  Samyo.request("/api/products/" + encodeURIComponent(slug))
    .then(function (result) {
      var product = result.product;
      var tint = /^#[\da-f]{6}$/i.test(product.colors && product.colors.tint || "") ? product.colors.tint : "#F0EAF7";
      var bottle = /^#[\da-f]{6}$/i.test(product.colors && product.colors.bottle || "") ? product.colors.bottle : "#CBB8F0";
      root.innerHTML = '<div class="product-detail__art" style="--tint:' + tint + ';--bottle:' + bottle + '">' +
        '<svg class="bottle" viewBox="0 0 100 150" aria-hidden="true"><use href="#bottle"/></svg></div>' +
        '<div><a class="back-link" href="shop.html">← Back to shop</a><h1 class="product-title">' +
        Samyo.escapeHtml(product.name) + '</h1><p class="muted">' + Samyo.escapeHtml(product.category) +
        '</p><p class="product-description">' + Samyo.escapeHtml(product.description || "") + '</p>' +
        '<span class="tag ' + (product.stock > 0 ? "tag--ok" : "") + '">' +
        (product.stock > 0 ? "In stock · " + product.stock + " available" : "Out of stock") + '</span>' +
        '<ul class="notes">' + ["top", "heart", "base"].map(function (note) {
          return '<li><b>' + note + '</b>' + Samyo.escapeHtml(product.notes && product.notes[note] || "—") + '</li>';
        }).join("") + '</ul><form id="add-to-cart-form"><fieldset class="form-group"><legend>Size</legend>' +
        product.sizes.map(function (size, index) {
          return '<label class="choice"><input type="radio" name="size" value="' + size.ml + '"' +
            (index === 0 ? " checked" : "") + '><span>' + size.ml + ' ml · ' + Samyo.money(size.price) + '</span></label>';
        }).join(" ") + '</fieldset><div class="form-group"><label class="label" for="qty">Quantity</label>' +
        '<input class="input input--qty" id="qty" name="qty" type="number" min="1" max="10" value="1"></div>' +
        '<p id="selected-price" class="product-detail__price"></p><button class="btn btn--block" type="submit"' +
        (product.stock < 1 ? " disabled" : "") + '>Add to cart</button></form></div>';

      var form = document.getElementById("add-to-cart-form");
      var price = document.getElementById("selected-price");
      function updatePrice() {
        var selected = product.sizes.find(function (size) { return size.ml === Number(form.size.value); });
        price.textContent = selected ? Samyo.money(selected.price) : "";
      }
      form.addEventListener("change", updatePrice);
      updatePrice();
      form.addEventListener("submit", async function (event) {
        event.preventDefault();
        if (!Samyo.requireUser()) return;
        var button = form.querySelector("button");
        button.disabled = true;
        try {
          await Samyo.request("/api/cart/items", {
            method: "POST",
            body: { productSlug: product.slug, sizeMl: Number(form.size.value), qty: Number(form.qty.value) }
          });
          await Samyo.updateNavigation();
          message.textContent = "Added to your cart.";
          message.className = "form-message form-message--ok";
        } catch (err) {
          message.textContent = err.message;
          message.className = "form-message form-message--error";
        } finally {
          button.disabled = product.stock < 1;
        }
      });
    })
    .catch(function (err) {
      message.textContent = err.message;
      message.className = "form-message form-message--error";
    });
})();
