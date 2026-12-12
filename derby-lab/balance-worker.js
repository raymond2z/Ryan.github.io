'use strict';
// The existing track data files attach to window in the main thread.
self.window = self;
importScripts('track-data.js', 'fit-data.js', 'track-profiles.js', 'physics.js',
              'model-math.js?v=20261213', 'fit.js?v=20261213', 'dynamics.js?v=20261213', 'balance.js?v=20261213');
self.onmessage = ({data}) => {
  try {
    self.postMessage(DerbyBalance.evaluate(data));
  } catch (error) {
    self.postMessage({error: error.message});
  }
};
