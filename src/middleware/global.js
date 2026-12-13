import { STATUS_CODES } from 'node:http';

const errorPages = {
  400: { title: 'Invalid request', message: 'Please check your information and try again.' },
  401: { title: 'Login required', message: 'Please log in to access this page.' },
  403: { title: 'Access denied', message: 'You do not have permission to access this page.' },
  404: { title: 'Page not found', message: 'We couldn’t find the page or record you requested.' },
  429: { title: 'Too many attempts', message: 'Please wait 15 minutes before trying again.' },
  500: { title: 'Something went wrong', message: 'We couldn’t complete your request. Please try again later.' },
};

export const logRequest = (req, res, next) => {
  console.log(`${req.method} ${req.path}`);
  next();
};

// Error handling adapted from the CSE 340 practice project.
// https://github.com/Jonathant4242/cse340-practice-Trok-2027/blob/main/src/middleware/global.js
export const httpError = (status, message) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

export const notFound = (req, res, next) => {
  next(httpError(404, 'Route not found'));
};

export const errorHandler = (error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  const requestedStatus = error.status ?? error.statusCode;
  let status = 500;
  if (Number.isInteger(requestedStatus) && requestedStatus >= 400 && requestedStatus <= 599) {
    status = requestedStatus;
  }

  if (status >= 500) {
    console.error(error);
  }

  const { title, message } = errorPages[status] || {
    title: STATUS_CODES[status] || 'Request failed',
    message: 'We couldn’t complete your request.',
  };
  const view = status === 404 ? 'errors/404' : 'errors/error';

  res.status(status).render(view, { title, status, message }, (renderError, html) => {
    if (renderError) {
      console.error(renderError);
      return res.status(500).type('text').send('Internal Server Error');
    }

    res.send(html);
  });
};
