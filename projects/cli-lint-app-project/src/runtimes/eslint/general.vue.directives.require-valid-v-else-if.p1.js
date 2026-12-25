// @description Require a valid v-else-if expression directly after v-if or v-else-if.
import vue from "eslint-plugin-vue";

const rule = vue.rules["valid-v-else-if"];

export default Object.assign({}, rule, {
    meta: Object.assign({}, rule.meta, {
        description: rule.meta.docs.description,
    }),
});
