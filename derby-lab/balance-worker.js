'use strict';
// The existing track data files attach to window in the main thread.
self.window = self;
importScripts('track-data.js', 'fit-data.js', 'track-profiles.js', 'physics.js?v=20261213b',
              'model-math.js?v=20261213b', 'fit.js?v=20261213b', 'dynamics.js?v=20261213b', 'balance.js?v=20261213b');
self.onmessage = ({data}) => {
  try {
    self.postMessage(DerbyBalance.evaluate(data));
  } catch (error) {
    self.postMessage({error: error.message});
  }
};
