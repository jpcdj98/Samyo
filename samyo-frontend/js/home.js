(function () {
  var grid = document.getElementById("featured-products");
  var status = document.getElementById("home-message");
  if (!grid) return;
  Samyo.request("/api/products")
    .then(function (result) {
      grid.innerHTML = result.products.slice(0, 3).map(Samyo.productCard).join("");
      if (!result.products.length) status.textContent = "Products are coming soon.";
    })
    .catch(function (err) { status.textContent = err.message; });
})();
