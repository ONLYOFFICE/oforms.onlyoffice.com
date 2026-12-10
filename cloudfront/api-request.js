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
//
// Also names the site's origin in x-site-origin, which the Lambda cannot learn from
// Host (the origin request policy drops it, since a Function URL refuses a Host it
// does not own): the editor's signed config calls back to the name it was opened at.
// Set here on every request, so a viewer's own x-site-origin never gets through.

function reply(statusCode, contentType, body, headers) {
  var out = { "content-type": { value: contentType } };
  for (var key in headers || {}) out[key] = { value: headers[key] };
  return {
    statusCode: statusCode,
    headers: out,
    body: { encoding: "text", data: body },
  };
}

// CloudFront Functions cap the instructions a request may run, and their regex steps
// apart: a test per character ran past the one, a loop over each character past the
// other, on a DocSpace query of some 950 characters. So the work is native: each
// "+"-separated part (a "+" is a space in a form query, %2B a plus) is decoded and
// encoded again, which hands the Lambda the same key or value. Only a part that will
// not decode or encode (a stray "%", half a surrogate pair) goes through the loop.
function encode(text) {
  var parts = text.split("+");
  for (var i = 0; i < parts.length; i++) {
    try {
      parts[i] = encodeURIComponent(decodeURIComponent(parts[i]));
    } catch (e) {
      parts[i] = encodeSlowly(parts[i]);
    }
  }
  return parts.join("+");
}

// Characters a Function URL takes raw, by code: the unreserved ones, "+" (a space in
// a form query) and the few others it accepts.
var SAFE = [];
(function () {
  var chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~+!*'(),:@";
  for (var i = 0; i < chars.length; i++) SAFE[chars.charCodeAt(i)] = true;
})();

var HEX = "0123456789ABCDEF";

function isHex(code) {
  return (
    (code >= 48 && code <= 57) ||
    (code >= 65 && code <= 70) ||
    (code >= 97 && code <= 102)
  );
}

// Safe characters and valid %XX escapes stay as they are; every other character
// becomes its UTF-8 %XX. No regular expressions, for the same cap.
function encodeSlowly(text) {
  var out = "";
  for (var i = 0; i < text.length; i++) {
    var code = text.charCodeAt(i);
    if (SAFE[code]) {
      out += text.charAt(i);
    } else if (
      code === 37 &&
      isHex(text.charCodeAt(i + 1)) &&
      isHex(text.charCodeAt(i + 2))
    ) {
      out += text.substr(i, 3);
      i += 2;
    } else if (code < 128) {
      out += "%" + HEX.charAt(code >> 4) + HEX.charAt(code & 15);
    } else if (code >= 0xd800 && code <= 0xdbff) {
      var low = text.charCodeAt(i + 1);
      // Half of a surrogate pair alone is nothing a key or value can be read as.
      if (low >= 0xdc00 && low <= 0xdfff) {
        out += encodeURIComponent(text.substr(i, 2));
        i += 1;
      }
    } else if (code < 0xdc00 || code > 0xdfff) {
      out += encodeURIComponent(text.charAt(i));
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
  var uri = request.uri;
  while (uri.length > 1 && uri.charAt(uri.length - 1) === "/") {
    uri = uri.slice(0, -1);
  }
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
  request.headers["x-site-origin"] = {
    value: "https://" + request.headers.host.value,
  };
  return request;
}
