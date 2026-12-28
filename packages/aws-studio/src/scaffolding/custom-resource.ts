export const customResourceStarter = `import type { CustomResourceEvent } from "aws-studio/config";

export const {{handler}} = async (event: CustomResourceEvent): Promise<void> => {
  switch (event.operation) {
    case "create":
      // Set up application state after creating the deployment.
      return;
    case "modify":
      // Reconcile application state after updating the deployment.
      return;
    case "delete":
      // Clean up application state while the deployment still exists.
      return;
    case "invoke":
      // Do the work once, when you choose Run in Studio (trigger: "manual").
      return;
  }
};
`;
