'use strict';
// The existing track data files attach to window in the main thread.
self.window = self;
importScripts('track-data.js', 'fit-data.js', 'track-profiles.js', 'physics.js?v=20261213c',
              'model-math.js?v=20261213c', 'fit.js?v=20261213c', 'dynamics.js?v=20261213c', 'balance.js?v=20261213c');
self.onmessage = ({data}) => {
  try {
    self.postMessage(DerbyBalance.evaluate(data));
  } catch (error) {
    self.postMessage({error: error.message});
  }
};
