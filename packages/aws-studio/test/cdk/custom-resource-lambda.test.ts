import assert from "node:assert/strict";
import { after, test } from "node:test";
import * as cdk from "aws-cdk-lib";
import { Template } from "aws-cdk-lib/assertions";
import { UserPool } from "aws-cdk-lib/aws-cognito";
import {
  CUSTOM_RESOURCE_OUTPUT_PREFIX,
  defineFrameworkConfig,
  getCloudTargets,
  getLocalTargets,
  resolveLambdaTarget,
  type FrameworkConfig,
} from "aws-studio/config";
import { createFrameworkWorkloads } from "aws-studio/cdk/framework-composition";
import { finalizeFrameworkResources, initializeFrameworkResources } from "aws-studio/cdk/framework-resources";
import { readAssemblyIdentity } from "../../cli/infrastructure-identity";
import { templateChanges } from "../../cli/deployment-plan";
import { defaults } from "./support/declarations";
import { copySourceFixtures } from "./support/source-fixtures";

const sources = copySourceFixtures(`custom-resource-lambda-${process.pid}`, ["workload-handler", "observed-lambda"]);
after(sources.cleanup);

const base = { defaults, http: [], webSocket: [], events: [], services: [], apiGateways: { http: false } } as const;
const env = { account: "111122223333", region: "us-east-1" };
const deployment = "hook-test";

function synthesize(config: FrameworkConfig, mode: "dev" | "prod", bundled = false) {
  const app = new cdk.App({ context: { "aws:cdk:bundling-stacks": bundled ? ["**"] : [] } });
  initializeFrameworkResources(app, { config, mode, deployment, env, readers: { env: {} } });
  const stackId = (id: string) => `${deployment}-${id}`;
  const identity = new cdk.Stack(app, stackId("Identity"), { env });
  const userPool = new UserPool(identity, "Pool");
  const workloads = createFrameworkWorkloads(app, {
    config, env, stackId, cloud: { mode }, frontendUrls: [],
    cognito: { userPool, userPoolClient: userPool.addClient("Client") },
  });
  finalizeFrameworkResources(app);
  return { workloads, assembly: readAssemblyIdentity(app.synth().directory) };
}

test("Custom Resource declarations compose typed targets and select the local and production lanes", () => {
  const config = defineFrameworkConfig({
    ...base,
    customResources: [
      { "setup-tenant": { productionHooks: { postCreate: true } } },
      { "local-test": { deploy: "local-only", productionHooks: { preDelete: true } } },
    ],
  });
  assert.equal(resolveLambdaTarget(config, "setup-tenant").directory, "compute/custom-resources/setup-tenant");
  assert.deepEqual(getLocalTargets(config, ["customResource"]).map(target => target.id), ["setup-tenant", "local-test"]);
  assert.deepEqual(getCloudTargets(config, ["customResource"], "dev"), []);
  const [hook] = getCloudTargets(config, ["customResource"], "prod");
  assert.equal(hook?.reference, "lambda:setup-tenant");
  assert.deepEqual(hook?.productionHooks, { postCreate: true });
  assert.throws(() => defineFrameworkConfig({ ...base, customResources: [{ hook: {} }, { hook: {} }] }), /declares "hook" twice/);
  assert.throws(() => defineFrameworkConfig({ ...base, customResources: { hook: { productionHooks: { preDelete: "yes" as never } } } }), /accepts boolean/);
  assert.throws(() => defineFrameworkConfig({ ...base, events: { hook: {} }, customResources: { hook: {} } }), /exactly one invocation surface/);
});

test("a run-once Custom Resource stays in Development and off the deployment lifecycle", () => {
  const declare = (hook: object) => defineFrameworkConfig({ ...base, customResources: { hook } });
  const [manual] = getLocalTargets(declare({ trigger: "manual", deploy: "local-only" }), ["customResource"]);
  assert.equal(manual?.trigger, "manual");
  for (const authored of [{}, { trigger: "lifecycle" }]) {
    const [lifecycle] = getLocalTargets(declare(authored), ["customResource"]);
    assert.equal(lifecycle?.trigger, undefined);
  }
  assert.doesNotThrow(() => declare({ trigger: "manual", deploy: "none" }));
  assert.doesNotThrow(() => declare({ trigger: "manual", deploy: "local-only", productionHooks: { preDelete: false } }));
  assert.throws(() => declare({ trigger: "manual" }), /customResources\["hook"\] runs once.*deploy: "local-only"/);
  for (const deploy of ["both", "cloud-only"]) assert.throws(() => declare({ trigger: "manual", deploy }), /Development only/);
  assert.throws(() => declare({ trigger: "manual", deploy: "local-only", productionHooks: { preDelete: true } }), /Turn off its productionHooks/);
  assert.throws(() => declare({ trigger: "once" }), /trigger must be "lifecycle" or "manual"/);
});

const configWithHooks = defineFrameworkConfig({
  ...base,
  customResources: {
    "setup-tenant": {
      directory: sources.directory("workload-handler"),
      productionHooks: { postCreate: true, postModify: false, preDelete: true },
      provisionedConcurrentExecutions: 1,
    },
    "manual-test": { directory: sources.directory("observed-lambda") },
  },
});

for (const bundled of [false, true]) {
  test(`${bundled ? "bundled" : "unbundled"} synth adds only the production hook stack`, () => {
    const empty = defineFrameworkConfig(base);
    for (const mode of ["dev", "prod"] as const) {
      const before = synthesize(empty, mode, bundled);
      const after = synthesize(configWithHooks, mode, bundled);
      const { [`${deployment}-CustomResourceLambdaFunctionsStack`]: hookStack, ...existingStacks } = after.assembly.stacks;
      assert.deepEqual(existingStacks, before.assembly.stacks);
      if (mode === "dev") {
        assert.equal(hookStack, undefined);
        assert.equal(after.workloads.customResourceHandlers, undefined);
        continue;
      }
      assert.ok(after.workloads.customResourceHandlers);
      assert.ok(hookStack);
      if (bundled) assert.ok(Object.values(hookStack.assets).some(assets => assets.length > 0));
      const template = Template.fromStack(after.workloads.customResourceHandlers);
      template.resourceCountIs("AWS::Lambda::Function", 2);
      template.hasResourceProperties("AWS::Lambda::Function", { Tags: [{ Key: "framework:stack-hooks", Value: "postCreate,preDelete" }] });
      const outputs = Object.values(template.toJSON().Outputs) as Array<{ Description: string; Value: unknown }>;
      const hookOutputs = outputs.filter(output => output.Description.startsWith(CUSTOM_RESOURCE_OUTPUT_PREFIX));
      assert.equal(hookOutputs.length, 1);
      assert.deepEqual(JSON.parse(hookOutputs[0]!.Description.slice(CUSTOM_RESOURCE_OUTPUT_PREFIX.length)), {
        id: "setup-tenant", events: { postCreate: true, preDelete: true },
      });
      const [alias] = Object.keys(template.findResources("AWS::Lambda::Alias"));
      assert.ok(alias);
      assert.deepEqual(hookOutputs[0]!.Value, { Ref: alias });
    }
  });
}

test("an explicitly cleared production hook stack remains updateable without Lambda outputs", () => {
  const config = defineFrameworkConfig({ ...base, customResources: [] });
  const { workloads } = synthesize(config, "prod");
  assert.ok(workloads.customResourceHandlers);
  const template = Template.fromStack(workloads.customResourceHandlers);
  template.resourceCountIs("AWS::Lambda::Function", 0);
  template.resourceCountIs("AWS::SSM::Parameter", 1);
  assert.ok(!JSON.stringify(template.toJSON().Outputs).includes(CUSTOM_RESOURCE_OUTPUT_PREFIX));
});

test("changing only production switches is a reviewable infrastructure update", () => {
  const before = synthesize(configWithHooks, "prod").workloads.customResourceHandlers!;
  const after = synthesize({
    ...configWithHooks,
    customResources: {
      ...configWithHooks.customResources,
      "setup-tenant": { ...configWithHooks.customResources["setup-tenant"], productionHooks: { postModify: true } },
    },
  }, "prod").workloads.customResourceHandlers!;
  const beforeTemplate = Template.fromStack(before).toJSON();
  const afterTemplate = Template.fromStack(after).toJSON();
  assert.deepEqual(Object.keys(afterTemplate.Resources), Object.keys(beforeTemplate.Resources));
  assert.deepEqual(templateChanges(beforeTemplate, afterTemplate).map(change => [change.type, change.action]), [["AWS::Lambda::Function", "modify"]]);
});
