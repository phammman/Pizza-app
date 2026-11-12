const AuthSession = require("../models/authSessionModel");

const revokeUserSessions = async (userId, io) => {
  await AuthSession.updateMany(
    { user: userId, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );

  io?.in(`user_${userId}`).disconnectSockets(true);
};

module.exports = revokeUserSessions;
