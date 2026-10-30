// Tests fail immediately if anything attempts a real network connection.
const net = require('node:net');
net.Socket.prototype.connect = function () { throw new Error('NETWORK DISABLED by offline test harness'); };
globalThis.fetch = async () => { throw new Error('NETWORK DISABLED by offline test harness'); };
process.env.MOZAIK_API_KEY = '';
