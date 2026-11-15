import createEngineRegionStructureRule from '../shared/create-engine-region-structure-rule.js';

export default createEngineRegionStructureRule({
    name: 'State',
    after: 'Event Listeners',
    index: 3,
    methods: ['subscribe', 'notify', 'getState'],
    orderedMethods: true,
    exclusiveMethods: true,
});
