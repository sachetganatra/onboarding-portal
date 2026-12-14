const sessionScript = `
(function () {
  var key = "launch_admin_session";
  var params = new URLSearchParams(location.search);
  if (params.get("error") === "session") sessionStorage.removeItem(key);
  var fromUrl = params.get("s");
  if (fromUrl) sessionStorage.setItem(key, fromUrl);
  var session = fromUrl || sessionStorage.getItem(key);
  if (location.pathname === "/admin/login") {
    if (session && params.get("error") !== "session") {
      location.replace("/admin?s=" + encodeURIComponent(session));
    }
    return;
  }
  if (!session) return;
  function carry(url) {
    var next = new URL(url, location.origin);
    if (next.origin !== location.origin) return url;
    if (next.pathname.indexOf("/admin") !== 0 && next.pathname.indexOf("/api/admin") !== 0) return url;
    if (!next.searchParams.get("s")) next.searchParams.set("s", session);
    return next.pathname + next.search + next.hash;
  }
  document.addEventListener("click", function (event) {
    var link = event.target && event.target.closest ? event.target.closest("a") : null;
    if (!link || !link.href) return;
    link.href = carry(link.href);
  }, true);
  document.addEventListener("submit", function (event) {
    var form = event.target;
    if (!form || !form.action) return;
    if (String(form.action).indexOf("/api/admin/logout") !== -1) {
      sessionStorage.removeItem(key);
      return;
    }
    form.action = carry(form.action);
    if (!form.querySelector("input[name=s]")) {
      var input = document.createElement("input");
      input.type = "hidden";
      input.name = "s";
      input.value = session;
      form.appendChild(input);
    }
  }, true);
})();
`;

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: sessionScript }} />
      {children}
    </>
  );
}
