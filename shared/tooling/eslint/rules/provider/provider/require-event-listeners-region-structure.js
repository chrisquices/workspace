import createEngineRegionStructureRule from '../shared/create-engine-region-structure-rule.js';

export default createEngineRegionStructureRule({
    name: 'Event Listeners',
    after: 'Init',
    index: 2,
    constants: ['cleanups'],
    methods: ['registerEventListener', 'registerAllEventListeners'],
});
