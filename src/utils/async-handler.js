// A higher order function = Takes a function as i/p
// Used because Express does NOT catch async errors by default.

// W/o this you have to do try-catch everywhere

const asyncHandler = (requestHandler) => {
    return (req, res, next) => {
        Promise
        .resolve(requestHandler(req, res, next))
        .catch((err) => next(err));
    }
};

export {asyncHandler}