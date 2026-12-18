// Forward rejected async route-handler promises to Express error middleware.
export default function wrapAsync(fn) {
    return function (req, res, next) {
      fn(req, res, next).catch(next);
    };
  };
