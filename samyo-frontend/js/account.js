(function () {
  var form = document.getElementById("account-form");
  if (!form || !Samyo.requireUser()) return;
  var message = document.getElementById("account-message");
  var nameInput = form.elements.namedItem("name");
  var emailInput = form.elements.namedItem("email");

  Samyo.request("/api/auth/me")
    .then(function (result) {
      nameInput.value = result.user.name;
      emailInput.value = result.user.email;
      Samyo.updateUser(result.user);
    })
    .catch(function (err) {
      Samyo.showMessage(message, err.message, "error");
    });

  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    var button = form.querySelector("button[type=submit]");
    button.disabled = true;
    Samyo.showMessage(message, "");
    try {
      var result = await Samyo.request("/api/auth/me", {
        method: "PATCH",
        body: { name: nameInput.value.trim(), email: emailInput.value.trim() }
      });
      nameInput.value = result.user.name;
      emailInput.value = result.user.email;
      Samyo.updateUser(result.user);
      Samyo.showMessage(message, "Profile updated.", "ok");
    } catch (err) {
      Samyo.showMessage(message, err.message, "error");
    } finally {
      button.disabled = false;
    }
  });
})();
