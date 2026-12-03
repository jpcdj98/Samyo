(function () {
  var message = document.getElementById("admin-message");
  if (!message) return;
  var user = Samyo.getUser();
  if (!Samyo.requireUser()) return;
  if (!user || user.role !== "admin") {
    message.textContent = "Admin access is required to manage this store.";
    message.className = "form-message form-message--error";
    return;
  }

  var form = document.getElementById("product-form");
  var productList = document.getElementById("admin-products");
  var orderList = document.getElementById("admin-orders");
  var userList = document.getElementById("admin-users");
  var customerForm = document.getElementById("customer-form");
  var customerId = document.getElementById("customer-id");
  var editSlug = document.getElementById("edit-slug");
  var transitions = {
    placed: ["preparing", "cancelled"],
    preparing: ["shipped", "cancelled"],
    shipped: ["delivered"],
    delivered: [],
    cancelled: []
  };
  function field(name) { return form.elements.namedItem(name); }
  function customerField(name) { return customerForm.elements.namedItem(name); }

  function report(error) {
    message.textContent = error.message || String(error);
    message.className = "form-message form-message--error";
  }

  async function loadProducts() {
    var result = await Samyo.request("/api/products/admin/all");
    productList.innerHTML = result.products.map(function (product) {
      var sizes = (product.sizes || []).map(function (size) {
        return size.ml + " ml: " + Samyo.money(size.price);
      }).join(" · ");
      return '<article class="admin-row"><div><h3>' + Samyo.escapeHtml(product.name) +
        '</h3><p class="muted">' + Samyo.escapeHtml(product.slug) + ' · ' +
        Samyo.escapeHtml(product.category) + ' · Stock ' + product.stock + ' · ' +
        Samyo.escapeHtml(sizes) + '</p><p class="muted">' + (product.isActive ? "Active" : "Hidden") +
        '</p></div><div class="admin-actions"><button class="btn btn--ghost" type="button" data-edit="' +
        Samyo.escapeHtml(product.slug) + '">Edit</button><button class="link-button" type="button" data-toggle="' +
        Samyo.escapeHtml(product.slug) + '" data-active="' + product.isActive + '">' +
        (product.isActive ? "Hide" : "Restore") + '</button></div></article>';
    }).join("") || '<p class="muted">No products in the database.</p>';
  }

  async function loadOrders() {
    var result = await Samyo.request("/api/orders/admin/all");
    orderList.innerHTML = result.orders.map(function (order) {
      var userInfo = order.user ? order.user.name + " · " + order.user.email : "Unknown customer";
      var options = ['<option value="' + Samyo.escapeHtml(order.status) + '">' + Samyo.escapeHtml(order.status) + '</option>']
        .concat((transitions[order.status] || []).map(function (status) {
          return '<option value="' + status + '">' + status + '</option>';
        })).join("");
      return '<article class="admin-row"><div><h3>' + Samyo.escapeHtml(order.orderNumber) +
        '</h3><p class="muted">' + Samyo.escapeHtml(userInfo) + '</p><p>' +
        order.items.map(function (item) {
          return Samyo.escapeHtml(item.name) + " " + item.sizeMl + " ml × " + item.qty;
        }).join(", ") + '</p><p><strong>' + Samyo.money(order.total) + '</strong> · Payment ' +
        Samyo.escapeHtml(order.payment.method) + ' (' + Samyo.escapeHtml(order.payment.status) +
        ')</p></div><label class="label">Status<select class="input" data-order-status="' +
        Samyo.escapeHtml(order.orderNumber) + '">' + options + '</select></label></article>';
    }).join("") || '<p class="muted">No orders yet.</p>';
  }

  async function loadUsers() {
    var result = await Samyo.request("/api/admin/users");
    userList.innerHTML = result.users.map(function (customer) {
      var active = customer.isActive !== false;
      return '<article class="admin-row"><div><h3>' + Samyo.escapeHtml(customer.name) +
        '</h3><p class="muted">' + Samyo.escapeHtml(customer.email) + ' · ' +
        (active ? "Active" : "Deactivated") + '</p></div><div class="admin-actions"><time>' +
        Samyo.escapeHtml(new Date(customer.createdAt).toLocaleDateString()) + '</time><button class="btn btn--ghost" type="button" data-edit-customer="' +
        Samyo.escapeHtml(customer._id) + '">Edit</button><button class="link-button" type="button" data-toggle-customer="' +
        Samyo.escapeHtml(customer._id) + '" data-active="' + active + '">' +
        (active ? "Deactivate" : "Reactivate") + '</button></div></article>';
    }).join("") || '<p class="muted">No registered users.</p>';
  }

  function resetForm() {
    form.reset();
    editSlug.value = "";
    document.getElementById("product-submit").textContent = "Add product";
  }

  productList.addEventListener("click", async function (event) {
    var editButton = event.target.closest("[data-edit]");
    var toggleButton = event.target.closest("[data-toggle]");
    if (editButton) {
      try {
        var result = await Samyo.request("/api/products/admin/" + encodeURIComponent(editButton.dataset.edit));
        var product = result.product;
        editSlug.value = product.slug;
        field("slug").value = product.slug;
        field("name").value = product.name;
        field("category").value = product.category;
        field("description").value = product.description || "";
        field("stock").value = product.stock;
        field("noteTop").value = product.notes && product.notes.top || "";
        field("noteHeart").value = product.notes && product.notes.heart || "";
        field("noteBase").value = product.notes && product.notes.base || "";
        field("tint").value = product.colors && product.colors.tint || "#F7F3FF";
        field("bottle").value = product.colors && product.colors.bottle || "#CBB8F0";
        [30, 50, 100].forEach(function (size) {
          var entry = product.sizes.find(function (item) { return item.ml === size; });
          field("price" + size).value = entry ? entry.price : "";
        });
        document.getElementById("product-submit").textContent = "Save changes";
        form.scrollIntoView({ behavior: "smooth" });
      } catch (err) { report(err); }
    } else if (toggleButton) {
      try {
        await Samyo.request("/api/products/" + encodeURIComponent(toggleButton.dataset.toggle), {
          method: "PUT",
          body: { isActive: toggleButton.dataset.active !== "true" }
        });
        await loadProducts();
        message.textContent = "Product visibility updated.";
        message.className = "form-message form-message--ok";
      } catch (err) { report(err); }
    }
  });

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    var sizes = [30, 50, 100].map(function (size) {
      var price = field("price" + size).value;
      return price === "" ? null : { ml: size, price: Number(price) };
    }).filter(Boolean);
    if (!sizes.length) {
      report(new Error("Enter a price for at least one product size."));
      return;
    }
    var body = {
      slug: field("slug").value.trim(),
      name: field("name").value.trim(),
      category: field("category").value,
      description: field("description").value.trim(),
      stock: Number(field("stock").value),
      notes: { top: field("noteTop").value.trim(), heart: field("noteHeart").value.trim(), base: field("noteBase").value.trim() },
      colors: { tint: field("tint").value, bottle: field("bottle").value },
      sizes: sizes
    };
    var button = document.getElementById("product-submit");
    button.disabled = true;
    try {
      if (editSlug.value) {
        await Samyo.request("/api/products/" + encodeURIComponent(editSlug.value), { method: "PUT", body: body });
      } else {
        await Samyo.request("/api/products", { method: "POST", body: body });
      }
      resetForm();
      await loadProducts();
      message.textContent = "Product saved.";
      message.className = "form-message form-message--ok";
    } catch (err) { report(err); }
    finally { button.disabled = false; }
  });

  document.getElementById("product-reset").addEventListener("click", resetForm);
  function resetCustomerForm() {
    customerForm.reset();
    customerId.value = "";
    customerField("password").required = true;
    customerField("password").placeholder = "";
    document.getElementById("customer-submit").textContent = "Create customer";
  }

  userList.addEventListener("click", async function (event) {
    var editButton = event.target.closest("[data-edit-customer]");
    var toggleButton = event.target.closest("[data-toggle-customer]");
    if (editButton) {
      try {
        var result = await Samyo.request("/api/admin/users/" + encodeURIComponent(editButton.dataset.editCustomer));
        customerId.value = result.user._id;
        customerField("name").value = result.user.name;
        customerField("email").value = result.user.email;
        customerField("password").value = "";
        customerField("password").required = false;
        customerField("password").placeholder = "Leave blank to keep current password";
        document.getElementById("customer-submit").textContent = "Save customer";
        customerForm.scrollIntoView({ behavior: "smooth" });
      } catch (err) { report(err); }
    } else if (toggleButton) {
      try {
        await Samyo.request("/api/admin/users/" + encodeURIComponent(toggleButton.dataset.toggleCustomer), {
          method: "PATCH",
          body: { isActive: toggleButton.dataset.active !== "true" }
        });
        await loadUsers();
        message.textContent = "Customer account status updated.";
        message.className = "form-message form-message--ok";
      } catch (err) { report(err); }
    }
  });

  customerForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    var body = {
      name: customerField("name").value.trim(),
      email: customerField("email").value.trim()
    };
    if (customerField("password").value) body.password = customerField("password").value;
    var button = document.getElementById("customer-submit");
    button.disabled = true;
    try {
      if (customerId.value) {
        await Samyo.request("/api/admin/users/" + encodeURIComponent(customerId.value), { method: "PATCH", body: body });
      } else {
        body.password = customerField("password").value;
        await Samyo.request("/api/admin/users", { method: "POST", body: body });
      }
      resetCustomerForm();
      await loadUsers();
      message.textContent = "Customer account saved.";
      message.className = "form-message form-message--ok";
    } catch (err) { report(err); }
    finally { button.disabled = false; }
  });

  document.getElementById("customer-reset").addEventListener("click", resetCustomerForm);
  orderList.addEventListener("change", async function (event) {
    var select = event.target.closest("[data-order-status]");
    if (!select || select.value === select.options[0].value) return;
    select.disabled = true;
    try {
      await Samyo.request("/api/orders/" + encodeURIComponent(select.dataset.orderStatus) + "/status", {
        method: "PATCH",
        body: { status: select.value }
      });
      await loadOrders();
      message.textContent = "Order status updated.";
      message.className = "form-message form-message--ok";
    } catch (err) {
      report(err);
      await loadOrders();
    }
  });

  Promise.all([loadProducts(), loadOrders(), loadUsers()]).catch(report);
})();
