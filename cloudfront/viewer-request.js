// CloudFront Function (runtime cloudfront-js-2.0), viewer request, on the
// distribution's default (S3) behavior. /api/* and /dashboard/* are separate
// behaviors pointing at the API origin and do not run it.
//
// The website's URLs over the prerendered files: `/de/<slug>` serves
// `/de/<slug>/index.html`, a trailing slash redirects away (canonicals have none),
// and the old website paths redirect as next.config.js did. Unknown paths reach S3
// as missing keys; the distribution's custom error response for 403 and 404 serves
// /404.html with status 404.

var REDIRECTS = {
  "/pdf-form-templates": "/?type=pdf",
  "/document-templates": "/?type=docx",
  "/spreadsheet-templates": "/?type=xlsx",
  "/presentation-templates": "/?type=pptx",
};

function redirect(location) {
  return {
    statusCode: 301,
    statusDescription: "Moved Permanently",
    headers: { location: { value: location } },
  };
}

// Values arrive as the browser sent them, already percent-encoded: passed on as is.
function queryString(querystring) {
  var parts = [];
  for (var key in querystring) {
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

  if (REDIRECTS[uri]) return redirect(REDIRECTS[uri]);

  // The website's search page is the catalog's search now.
  if (uri === "/searchresult" || /^\/[a-z]{2}\/searchresult$/.test(uri)) {
    var query = request.querystring.query;
    var prefix = uri.length > "/searchresult".length ? uri.slice(0, 3) : "";
    return redirect((prefix || "/") + (query ? "?q=" + query.value : ""));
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
