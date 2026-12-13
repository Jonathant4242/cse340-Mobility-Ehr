import * as communication from '../../models/communication/communication.js';
import { getActiveCounts } from '../../models/accounts/management.js';
import { httpError } from '../../middleware/global.js';
import { cleanText, readPositiveInteger } from '../forms/fields.js';

const readText = (value) => {
  const text = cleanText(value);
  if (!text) {
    throw httpError(400, 'Enter a message or response');
  }
  return text;
};

const finishUpdate = (req, res, saved, notice) => {
  if (!saved) {
    return res.status(400).render('errors/error', {
      status: 400,
      title: 'Request not updated',
      message: 'The request may have changed. Return to My account and review the latest details before trying again.',
    });
  }
  req.session.requestNotice = notice;
  res.redirect(303, '/dashboard');
};

// Dashboard adapted from CSE 340, Building a Login System with Session Management.
// https://github.com/Jonathant4242/cse340-practice-Trok-2027/blob/main/src/controllers/forms/login.js
export const dashboardPage = async (req, res) => {
  const { user } = res.locals;
  const requests = await communication.getRequests(user);
  const people = await communication.getRequestOptions(user);
  const staffIds = people.staff.map(person => person.account_id);
  const isAdmin = user.role === 'admin';
  const openRequests = requests.filter(request => request.status !== 'Completed');
  const counts = isAdmin ? await getActiveCounts() : null;

  if (isAdmin) {
    counts.unassigned = openRequests.filter(request => request.status === 'Submitted').length;
    for (const request of openRequests) {
      request.needsReassignment = request.status === 'Assigned' && !request.response &&
        !staffIds.includes(request.assigned_to);
    }
  }

  const requestNotice = req.session.requestNotice;
  delete req.session.requestNotice;

  res.render('dashboard', {
    title: 'My account',
    isAdmin,
    counts,
    staffReady: staffIds.includes(user.account_id),
    isPatient: user.role === 'patient',
    isTherapist: user.role === 'therapist',
    openRequests,
    completedRequests: requests.filter(request => request.status === 'Completed'),
    people,
    requestNotice,
  });
};

export const listRequests = async (req, res) => {
  const requests = await communication.getRequests(res.locals.user);
  res.json(requests);
};

export const requestHistory = async (req, res) => {
  const requestId = readPositiveInteger(req.params.requestId);
  const history = await communication.getRequestHistory(requestId);
  if (!history.length) throw httpError(404, 'Request history not found');
  if (req.accepts(['json', 'html']) === 'html') {
    return res.render('communication/history', { title: `Request #${requestId} history`, history });
  }
  res.json(history);
};

export const callbackHistory = async (req, res) => {
  const { user } = res.locals;
  if (user.role !== 'patient') throw httpError(403, 'Patient access required');

  const requestId = readPositiveInteger(req.params.requestId);
  const history = await communication.getCallbackHistory(requestId, user.account_id);
  if (!history.length) throw httpError(404, 'Callback not found');
  res.render('communication/history', { title: `Callback #${requestId} status history`, history });
};

// Form handling adapted from CSE 340, Building Your First Form: Contact Us.
// https://github.com/Jonathant4242/cse340-practice-Trok-2027/blob/main/src/controllers/forms/contact.js
export const submitRequest = async (req, res) => {
  const { user } = res.locals;
  const { requestType, preferredTherapistId, message } = req.body;

  if (!['Callback', 'Follow-up'].includes(requestType)) {
    throw httpError(400, 'Invalid request type');
  }

  const isPatient = user.role === 'patient';
  const patientId = isPatient && req.body.patientId === undefined
    ? user.account_id
    : readPositiveInteger(req.body.patientId);

  if (isPatient && (requestType !== 'Callback' || patientId !== user.account_id)) {
    throw httpError(403, 'Patients can only request a callback for themselves');
  }
  if (user.role === 'therapist' && requestType !== 'Follow-up') {
    throw httpError(403, 'Therapists can only submit follow-ups');
  }

  const request = await communication.createRequest(user, {
    patientId,
    requestType,
    preferredTherapistId: preferredTherapistId ? readPositiveInteger(preferredTherapistId) : null,
    message: readText(message),
  });
  finishUpdate(req, res, request, `${requestType} submitted to the front desk.`);
};

export const assignRequest = async (req, res) => {
  const requestId = readPositiveInteger(req.params.requestId);
  const assignedTo = readPositiveInteger(req.body.assignedTo);
  const request = await communication.assignRequest(res.locals.user, requestId, assignedTo);
  finishUpdate(req, res, request, `Assignment saved for request #${requestId}.`);
};

export const completeRequest = async (req, res) => {
  const requestId = readPositiveInteger(req.params.requestId);
  const request = await communication.completeRequest(res.locals.user, requestId);
  finishUpdate(req, res, request, `Request #${requestId} completed.`);
};

export const editMessage = async (req, res) => {
  const requestId = readPositiveInteger(req.params.requestId);
  const message = readText(req.body.message);
  const saved = await communication.updateMessage(res.locals.user, requestId, message);
  finishUpdate(req, res, saved, 'Message updated.');
};

export const removeMessage = async (req, res) => {
  const requestId = readPositiveInteger(req.params.requestId);
  const saved = await communication.updateMessage(res.locals.user, requestId, null);
  finishUpdate(req, res, saved, 'Message removed. The callback request is still open.');
};

export const respond = async (req, res) => {
  const { user } = res.locals;
  if (!['admin', 'therapist'].includes(user.role)) {
    throw httpError(403, 'Staff access required');
  }
  const requestId = readPositiveInteger(req.params.requestId);
  const response = readText(req.body.response);
  const messageVersion = readPositiveInteger(req.body.messageVersion);
  const saved = await communication.addResponse(user, requestId, response, messageVersion);
  finishUpdate(req, res, saved, `Response saved for request #${requestId}.`);
};

export const flagMessage = async (req, res) => {
  const requestId = readPositiveInteger(req.params.requestId);
  const value = req.body.isFlagged;
  if (!['true', 'false'].includes(value)) throw httpError(400, 'Invalid flag');

  const isFlagged = value === 'true';
  const saved = await communication.flagMessage(res.locals.user.account_id, requestId, isFlagged);
  if (saved === null) throw httpError(403, 'Admin access required');
  finishUpdate(req, res, saved, isFlagged ? 'Message flagged.' : 'Flag removed.');
};
