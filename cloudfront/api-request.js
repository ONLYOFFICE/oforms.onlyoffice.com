// CloudFront Function (runtime cloudfront-js-2.0), viewer request, on the
// distribution's /api/* and /dashboard/* behaviors, whose origin is the API Lambda
// (server/lambda.ts).
//
// Answers the two POSTs whose answer never depends on the request, so they never
// reach the Lambda: its origin access control would require a signed body
// (x-amz-content-sha256) that Document Server and DocSpace do not send, and its
// payload limit (6 MB) would cut a large upload off.
//
//   /api/upload           DocSpace's "Submit to gallery" posts the form, then opens
//                         the URL this answers with. Nothing is kept: the page asks
//                         for the form by email.
//   /api/editor-callback  Document Server reports a fill-only session. Nothing is
//                         saved back, since the visitor downloads the filled form,
//                         but it expects this acknowledgement.
//
// Passes the rest to the Lambda with its query string re-encoded. A Function URL
// answers 400 (InvalidQueryStringException) to a query with [, ], $, |, ", ^, {, },
// `, \ or a stray % left raw, and Strapi's keys (`filters[name_form][$containsi]`,
// `pagination[page]`) are full of them: browsers, Desktop's included, send them as
// typed. The Lambda decodes the query, so it reads the same keys and values.

function reply(statusCode, contentType, body, headers) {
  var out = { "content-type": { value: contentType } };
  for (var key in headers || {}) out[key] = { value: headers[key] };
  return {
    statusCode: statusCode,
    headers: out,
    body: { encoding: "text", data: body },
  };
}

// Unreserved characters, "+" (a space in a form query) and valid %XX escapes stay as
// they are; every other character becomes its UTF-8 %XX.
function encode(text) {
  var out = "";
  for (var i = 0; i < text.length; i++) {
    var ch = text.charAt(i);
    var code = text.charCodeAt(i);
    if (/[A-Za-z0-9\-._~+]/.test(ch)) {
      out += ch;
    } else if (ch === "%" && /^[0-9A-Fa-f]{2}$/.test(text.substr(i + 1, 2))) {
      out += ch;
    } else if (code < 128) {
      out += (code < 16 ? "%0" : "%") + code.toString(16).toUpperCase();
    } else {
      try {
        out += encodeURIComponent(ch);
      } catch (e) {
        // Half of a surrogate pair: nothing a key or value can be read as.
      }
    }
  }
  return out;
}

function encodeQuery(querystring) {
  var out = {};
  for (var key in querystring) {
    var entry = querystring[key];
    var values = (entry.multiValue ? entry.multiValue : [entry]).map(
      function (item) {
        return { value: encode(item.value) };
      },
    );
    out[encode(key)] =
      values.length > 1
        ? { value: values[0].value, multiValue: values }
        : values[0];
  }
  return out;
}

function handler(event) {
  var request = event.request;
  var uri = request.uri.replace(/\/+$/, "");
  var post = request.method === "POST";
  var json = "application/json; charset=utf-8";

  if (uri === "/api/upload") {
    return post
      ? reply(
          200,
          "text/html; charset=utf-8",
          "https://" + request.headers.host.value + "/form-submit",
        )
      : reply(405, json, '{"error":"Method not allowed"}', { allow: "POST" });
  }
  if (uri === "/api/editor-callback") {
    return post
      ? reply(200, json, '{"error":0}')
      : reply(405, json, '{"error":1}', { allow: "POST" });
  }
  request.querystring = encodeQuery(request.querystring);
  return request;
}
