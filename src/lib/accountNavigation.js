export const isManagementRole = role => ['superadmin', 'admin', 'support', 'editor'].includes(role);

export const accountDestination = role => isManagementRole(role) ? '/admin' : '/account';
