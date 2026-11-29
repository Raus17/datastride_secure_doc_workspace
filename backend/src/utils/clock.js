// Call as clock.now() (not destructured) so tests can replace it to fake the clock.
module.exports = { now: () => Date.now() };
