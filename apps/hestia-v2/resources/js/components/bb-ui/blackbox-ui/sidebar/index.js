// Barrel re-export — mirrors bits-ui's `<Sidebar.Root>` compound shape.
// `import * as Sidebar from '.../sidebar'` then `<Sidebar.Root>`,
// `<Sidebar.Brand>`, `<Sidebar.Header>`, `<Sidebar.Actions>`,
// `<Sidebar.Content>`, `<Sidebar.Section>`, `<Sidebar.Tree>`,
// `<Sidebar.MenuItem>`.
import Root     from './Sidebar.svelte';
import Brand    from './SidebarBrand.svelte';
import Header   from './SidebarHeader.svelte';
import Actions  from './SidebarActions.svelte';
import Content  from './SidebarContent.svelte';
import Section  from './SidebarSection.svelte';
import Tree     from './SidebarTree.svelte';
import MenuItem from './SidebarMenuItem.svelte';

export { Root, Brand, Header, Actions, Content, Section, Tree, MenuItem };
