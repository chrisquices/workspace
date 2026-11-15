import createEngineRegionStructureRule from '../shared/create-engine-region-structure-rule.js';

export default createEngineRegionStructureRule({
    name: 'Init',
    after: 'Configuration',
    index: 1,
    methods: ['init'],
});
