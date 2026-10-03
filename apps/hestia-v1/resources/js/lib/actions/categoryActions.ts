import { fail } from '@sveltejs/kit';

import { deleteCategory, storeCategory, updateCategory } from '$lib/server/services/categoryService';

export const categoryActions = (module: string) => ({
	storeCategory: async ({ request }: { request: Request }) => {
		const data = await request.formData();
		const name = data.get('name') as string;

		const result = await storeCategory({ module, name });

		if (!result.success) return fail(400, { message: result.message });
		return { message: result.message };
	},

	updateCategory: async ({ request }: { request: Request }) => {
		const data = await request.formData();
		const categoryUid = data.get('categoryUid') as string;
		const name = data.get('name') as string;
		const order = Number(data.get('order'));
		const isDefaultRaw = data.get('isDefault');
		const isDefault = isDefaultRaw === null ? null : isDefaultRaw === 'true';

		const result = await updateCategory({ uid: categoryUid, name, order, isDefault });

		if (!result.success) return fail(400, { message: result.message });
		return { message: result.message };
	},

	deleteCategory: async ({ request }: { request: Request }) => {
		const data = await request.formData();
		const categoryUid = data.get('categoryUid') as string;

		const result = await deleteCategory({ uid: categoryUid });

		if (!result.success) return fail(400, { message: result.message });
		return { message: result.message };
	},
});