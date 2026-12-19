export const usePermission = () => {
  const checkPermission = (permission: string) => {
    // In COJ IVR, we assume full permission for now or integrate with COJ's RBAC later.
    return true;
  };

  return { checkPermission };
};
