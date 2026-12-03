(function () {
  var grid = document.getElementById("product-grid");
  var status = document.getElementById("shop-message");
  if (!grid) return;

  async function loadProducts() {
    grid.innerHTML = "";
    status.textContent = "Loading products…";
    var params = new URLSearchParams(location.search);
    var query = new URLSearchParams();
    if (params.get("category")) query.set("category", params.get("category"));
    if (params.get("q")) query.set("q", params.get("q"));
    try {
      var result = await Samyo.request("/api/products" + (query.toString() ? "?" + query.toString() : ""));
      grid.innerHTML = result.products.map(Samyo.productCard).join("");
      status.textContent = result.products.length ? "" : "No products match your search.";
    } catch (err) {
      status.textContent = err.message;
      status.className = "form-message form-message--error";
    }
  }

  var category = new URLSearchParams(location.search).get("category");
  var search = document.getElementById("shop-search");
  if (search) search.value = new URLSearchParams(location.search).get("q") || "";
  document.querySelectorAll(".chip-row a").forEach(function (link) {
    var linkCategory = new URL(link.href).searchParams.get("category");
    link.setAttribute("aria-current", (linkCategory || "") === (category || "") ? "true" : "false");
  });
  loadProducts();
})();
