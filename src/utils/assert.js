function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function assertTruthy(value, message) {
  if (!value) throw new Error(message);
}

module.exports = { assert, assertTruthy };
