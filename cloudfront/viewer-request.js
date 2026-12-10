// CloudFront Function (runtime cloudfront-js-2.0), viewer request, on the
// distribution's default (S3) behavior. /api/* and /dashboard/* are separate
// behaviors pointing at the API origin and do not run it.
//
// The website's URLs over the prerendered files: `/de/<slug>` serves
// `/de/<slug>/index.html`, a trailing slash redirects away (canonicals have none),
// and the old website paths redirect as next.config.js did. Unknown paths reach S3
// as missing keys; the distribution's custom error response for 403 and 404 serves
// /404.html with status 404.

// The old type pages, under any language prefix as Next's i18n routing took them,
// to the catalog filtered by type: the value of ?type=.
var REDIRECTS = {
  "/pdf-form-templates": "pdf",
  "/document-templates": "docx",
  "/spreadsheet-templates": "xlsx",
  "/presentation-templates": "pptx",
};

// The site's languages (src/locale.ts SUPPORTED). English has no prefix: the
// website also answered /en/<path>, with the unprefixed page as its canonical.
var LOCALE_PATH = /^\/(ar|de|en|es|fr|it|ja|pt|zh)(\/.*)?$/;

function redirect(location) {
  return {
    statusCode: 301,
    statusDescription: "Moved Permanently",
    headers: { location: { value: location } },
  };
}

// Values arrive as the browser sent them, already percent-encoded: passed on as is.
// `skip` leaves one key out, for a redirect that sets it itself.
function queryString(querystring, skip) {
  var parts = [];
  for (var key in querystring) {
    if (key === skip) continue;
    var entry = querystring[key];
    var values = entry.multiValue ? entry.multiValue : [entry];
    for (var i = 0; i < values.length; i++) {
      parts.push(key + "=" + values[i].value);
    }
  }
  return parts.length ? "?" + parts.join("&") : "";
}

function handler(event) {
  var request = event.request;
  var uri = request.uri;

  // The language's prefix ("" for English) and the path after it.
  var match = LOCALE_PATH.exec(uri);
  var prefix = match && match[1] !== "en" ? "/" + match[1] : "";
  var path = match ? match[2] || "/" : uri;

  var type = REDIRECTS[path];
  if (type) {
    var rest = queryString(request.querystring, "type");
    return redirect(
      (prefix || "/") + "?type=" + type + (rest ? "&" + rest.slice(1) : ""),
    );
  }

  // The website's search page is the catalog's search now.
  if (path === "/searchresult") {
    var query = request.querystring.query;
    return redirect((prefix || "/") + (query ? "?q=" + query.value : ""));
  }

  if (match && match[1] === "en") {
    return redirect(path + queryString(request.querystring));
  }

  if (uri.length > 1 && uri.charAt(uri.length - 1) === "/") {
    return redirect(uri.replace(/\/+$/, "") + queryString(request.querystring));
  }

  // A page is a path whose last segment has no dot: slugs never do, files always do.
  var last = uri.slice(uri.lastIndexOf("/") + 1);
  if (last.indexOf(".") === -1) {
    request.uri = uri === "/" ? "/index.html" : uri + "/index.html";
  }
  return request;
}
