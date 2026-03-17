// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Integration tests ported from autorest.bicep firewalls spec.
 * Tests child resources and more complex type hierarchies.
 *
 * Reference: https://github.com/Azure/bicep-types-az/tree/main/src/autorest.bicep/test/integration
 */
import path from "path";
import { mkdirSync, writeFileSync } from "fs";
import { describe, it, expect, beforeAll } from "vitest";
import { emit, emitBothModes } from "../test-host.js";

// Write output to test/generated/ in the project root (not dist/)
const PROJECT_ROOT = path.resolve(__dirname, "../../..");
const OUTPUT_DIR = path.resolve(PROJECT_ROOT, "test/generated/firewalls");

const armPrelude = `
import "@typespec/http";
import "@typespec/rest";
import "@typespec/versioning";
import "@azure-tools/typespec-azure-core";
import "@azure-tools/typespec-azure-resource-manager";

using TypeSpec.Http;
using TypeSpec.Rest;
using TypeSpec.Versioning;
using Azure.Core;
using Azure.ResourceManager;
`;

/**
 * TypeSpec equivalent of the firewalls spec's Microsoft.Network provider.
 * Simplified version focusing on AzureFirewall with child resources.
 */
const firewallsSpec = `
${armPrelude}

@armProviderNamespace
@service(#{ title: "Microsoft.Network" })
@versioned(Versions)
namespace Microsoft.Network;

enum Versions {
  @useDependency(Azure.ResourceManager.CommonTypes.Versions.v5)
  v2021_08_01: "2021-08-01",
}

// =============================================
// AzureFirewall — main tracked resource
// =============================================
model AzureFirewall is TrackedResource<AzureFirewallPropertiesFormat> {
  @doc("The name of the Azure Firewall.")
  @key("azureFirewallName")
  @segment("azureFirewalls")
  @path
  name: string;

  @doc("A list of availability zones denoting where the resource needs to come from.")
  zones?: string[];
}

model AzureFirewallPropertiesFormat {
  @doc("Collection of application rule collections used by Azure Firewall.")
  applicationRuleCollections?: AzureFirewallApplicationRuleCollection[];

  @doc("Collection of NAT rule collections used by Azure Firewall.")
  natRuleCollections?: AzureFirewallNatRuleCollection[];

  @doc("Collection of network rule collections used by Azure Firewall.")
  networkRuleCollections?: AzureFirewallNetworkRuleCollection[];

  @doc("IP configuration of the Azure Firewall resource.")
  ipConfigurations?: AzureFirewallIPConfiguration[];

  @doc("The operation mode for Threat Intelligence.")
  threatIntelMode?: AzureFirewallThreatIntelMode;

  @doc("The virtualHub to which the firewall belongs.")
  virtualHub?: SubResource;

  @doc("The firewallPolicy associated with this azure firewall.")
  firewallPolicy?: SubResource;

  @doc("IP addresses associated with AzureFirewall.")
  @visibility(Lifecycle.Read)
  hubIPAddresses?: HubIPAddresses;

  @doc("The Azure Firewall Resource SKU.")
  sku?: AzureFirewallSku;

  @doc("The additional properties used to further config this azure firewall.")
  additionalProperties?: Record<string>;

  @doc("The provisioning state of the Azure Firewall resource.")
  @visibility(Lifecycle.Read)
  provisioningState?: ProvisioningState;
}

model AzureFirewallApplicationRuleCollection {
  @doc("Properties of the azure firewall application rule collection.")
  properties?: AzureFirewallApplicationRuleCollectionPropertiesFormat;

  @doc("The name of the resource that is unique within the Azure firewall.")
  name?: string;
}

model AzureFirewallApplicationRuleCollectionPropertiesFormat {
  @doc("Priority of the application rule collection resource.")
  priority?: int32;

  @doc("The action type of a rule collection.")
  action?: AzureFirewallRCAction;

  @doc("Collection of rules used by a application rule collection.")
  rules?: AzureFirewallApplicationRule[];

  @doc("The provisioning state of the application rule collection resource.")
  @visibility(Lifecycle.Read)
  provisioningState?: ProvisioningState;
}

model AzureFirewallRCAction {
  @doc("The type of action.")
  type?: AzureFirewallRCActionType;
}

union AzureFirewallRCActionType {
  string,
  Allow: "Allow",
  Deny: "Deny",
}

model AzureFirewallApplicationRule {
  @doc("Name of the application rule.")
  name?: string;

  @doc("Description of the rule.")
  description?: string;

  @doc("List of source IP addresses for this rule.")
  sourceAddresses?: string[];

  @doc("Array of ApplicationRuleProtocols.")
  protocols?: AzureFirewallApplicationRuleProtocol[];

  @doc("List of FQDNs for this rule.")
  targetFqdns?: string[];

  @doc("List of FQDN Tags for this rule.")
  fqdnTags?: string[];

  @doc("List of source IpGroups for this rule.")
  sourceIpGroups?: string[];
}

model AzureFirewallApplicationRuleProtocol {
  @doc("Protocol type.")
  protocolType?: AzureFirewallApplicationRuleProtocolType;

  @doc("Port number for the protocol, cannot be greater than 64000.")
  @minValue(0)
  @maxValue(64000)
  port?: int32;
}

union AzureFirewallApplicationRuleProtocolType {
  string,
  Http: "Http",
  Https: "Https",
  Mssql: "Mssql",
}

model AzureFirewallNatRuleCollection {
  @doc("Properties of the azure firewall NAT rule collection.")
  properties?: AzureFirewallNatRuleCollectionProperties;

  @doc("The name of the resource that is unique within the Azure firewall.")
  name?: string;
}

model AzureFirewallNatRuleCollectionProperties {
  @doc("Priority of the NAT rule collection resource.")
  priority?: int32;

  @doc("The action type of a NAT rule collection.")
  action?: AzureFirewallNatRCAction;

  @doc("Collection of rules used by a NAT rule collection.")
  rules?: AzureFirewallNatRule[];

  @doc("The provisioning state of the NAT rule collection resource.")
  @visibility(Lifecycle.Read)
  provisioningState?: ProvisioningState;
}

model AzureFirewallNatRCAction {
  @doc("The type of action.")
  type?: AzureFirewallNatRCActionType;
}

union AzureFirewallNatRCActionType {
  string,
  Snat: "Snat",
  Dnat: "Dnat",
}

model AzureFirewallNatRule {
  @doc("Name of the NAT rule.")
  name?: string;

  @doc("Description of the rule.")
  description?: string;

  @doc("List of source IP addresses for this rule.")
  sourceAddresses?: string[];

  @doc("List of destination IP addresses for this rule.")
  destinationAddresses?: string[];

  @doc("List of destination ports.")
  destinationPorts?: string[];

  @doc("Array of AzureFirewallNetworkRuleProtocols applicable to this NAT rule.")
  protocols?: AzureFirewallNetworkRuleProtocol[];

  @doc("The translated address for this NAT rule.")
  translatedAddress?: string;

  @doc("The translated port for this NAT rule.")
  translatedPort?: string;

  @doc("The translated FQDN for this NAT rule.")
  translatedFqdn?: string;

  @doc("List of source IpGroups for this rule.")
  sourceIpGroups?: string[];
}

model AzureFirewallNetworkRuleCollection {
  @doc("Properties of the azure firewall network rule collection.")
  properties?: AzureFirewallNetworkRuleCollectionPropertiesFormat;

  @doc("The name of the resource that is unique within the Azure firewall.")
  name?: string;
}

model AzureFirewallNetworkRuleCollectionPropertiesFormat {
  @doc("Priority of the network rule collection resource.")
  priority?: int32;

  @doc("The action type of a rule collection.")
  action?: AzureFirewallRCAction;

  @doc("Collection of rules used by a network rule collection.")
  rules?: AzureFirewallNetworkRule[];

  @doc("The provisioning state of the network rule collection resource.")
  @visibility(Lifecycle.Read)
  provisioningState?: ProvisioningState;
}

model AzureFirewallNetworkRule {
  @doc("Name of the network rule.")
  name?: string;

  @doc("Description of the rule.")
  description?: string;

  @doc("Array of AzureFirewallNetworkRuleProtocols.")
  protocols?: AzureFirewallNetworkRuleProtocol[];

  @doc("List of source IP addresses for this rule.")
  sourceAddresses?: string[];

  @doc("List of destination IP addresses.")
  destinationAddresses?: string[];

  @doc("List of destination ports.")
  destinationPorts?: string[];

  @doc("List of destination FQDNs.")
  destinationFqdns?: string[];

  @doc("List of source IpGroups for this rule.")
  sourceIpGroups?: string[];

  @doc("List of destination IpGroups for this rule.")
  destinationIpGroups?: string[];
}

union AzureFirewallNetworkRuleProtocol {
  string,
  TCP: "TCP",
  UDP: "UDP",
  Any: "Any",
  ICMP: "ICMP",
}

model AzureFirewallIPConfiguration {
  @doc("Properties of the azure firewall IP configuration.")
  properties?: AzureFirewallIPConfigurationPropertiesFormat;

  @doc("Name of the resource that is unique within a resource group.")
  name?: string;
}

model AzureFirewallIPConfigurationPropertiesFormat {
  @doc("Reference to the subnet resource.")
  subnet?: SubResource;

  @doc("Reference to the PublicIP resource.")
  publicIPAddress?: SubResource;

  @doc("The provisioning state of the Azure Firewall IP configuration resource.")
  @visibility(Lifecycle.Read)
  provisioningState?: ProvisioningState;
}

union AzureFirewallThreatIntelMode {
  string,
  Alert: "Alert",
  Deny: "Deny",
  Off: "Off",
}

model SubResource {
  @doc("Resource ID.")
  id?: string;
}

model HubIPAddresses {
  @doc("Public IP addresses associated with azure firewall.")
  publicIPs?: HubPublicIPAddresses;

  @doc("Private IP Address associated with azure firewall.")
  privateIPAddress?: string;
}

model HubPublicIPAddresses {
  @doc("The list of Public IP addresses associated with azure firewall or IP addresses to be retained.")
  addresses?: AzureFirewallPublicIPAddress[];

  @doc("The number of Public IP addresses associated with azure firewall.")
  count?: int32;
}

model AzureFirewallPublicIPAddress {
  @doc("Public IP Address value.")
  address?: string;
}

model AzureFirewallSku {
  @doc("Name of an Azure Firewall SKU.")
  name?: AzureFirewallSkuName;

  @doc("Tier of an Azure Firewall.")
  tier?: AzureFirewallSkuTier;
}

union AzureFirewallSkuName {
  string,
  AZFW_VNet: "AZFW_VNet",
  AZFW_Hub: "AZFW_Hub",
}

union AzureFirewallSkuTier {
  string,
  Standard: "Standard",
  Premium: "Premium",
  Basic: "Basic",
}

union ProvisioningState {
  string,
  Succeeded: "Succeeded",
  Updating: "Updating",
  Deleting: "Deleting",
  Failed: "Failed",
}

@armResourceOperations
interface AzureFirewalls {
  get is ArmResourceRead<AzureFirewall>;
  createOrUpdate is ArmResourceCreateOrReplaceAsync<AzureFirewall>;
  delete is ArmResourceDeleteAsync<AzureFirewall>;
}
`;

function writeRawFiles(files: Record<string, string>, baseDir: string) {
  for (const [relativePath, content] of Object.entries(files)) {
    const fullPath = path.join(baseDir, relativePath);
    mkdirSync(path.dirname(fullPath), { recursive: true });
    writeFileSync(fullPath, content, "utf-8");
  }
}

/** Persisted output for inspection */
let typesOutput: Record<string, string> = {};
let bothOutput: { typesFiles: Record<string, string>; schemaFiles: Record<string, string> } = {
  typesFiles: {},
  schemaFiles: {},
};

describe("integration: firewalls spec", () => {
  beforeAll(async () => {
    typesOutput = await emit(firewallsSpec);
    bothOutput = await emitBothModes(firewallsSpec);

    // Write raw output files for inspection
    writeRawFiles(typesOutput, path.join(OUTPUT_DIR, "bicep"));
    writeRawFiles(bothOutput.schemaFiles, path.join(OUTPUT_DIR, "arm-schema"));
  });

  describe("bicep types", () => {
    it("generates types.json for Microsoft.Network/azureFirewalls", () => {
      const typesJsonPath = "microsoft.network/2021-08-01/types.json";
      expect(typesOutput[typesJsonPath]).toBeDefined();

      const types = JSON.parse(typesOutput[typesJsonPath]);
      expect(Array.isArray(types)).toBe(true);

      const resourceTypes = types.filter((t: any) => t.$type === "ResourceType");
      const azureFirewall = resourceTypes.find(
        (rt: any) => rt.name === "Microsoft.Network/azureFirewalls@2021-08-01",
      );
      expect(azureFirewall).toBeDefined();
      expect(azureFirewall.readableScopes).toBe(8);
      expect(azureFirewall.writableScopes).toBe(8);
    });

    it("generates ObjectTypes for nested rule collections", () => {
      const types = JSON.parse(typesOutput["microsoft.network/2021-08-01/types.json"]);

      const objectTypes = types.filter((t: any) => t.$type === "ObjectType");
      const objectTypeNames = objectTypes.map((t: any) => t.name);

      expect(
        objectTypeNames.some((n: string) =>
          n.includes("AzureFirewallApplicationRuleCollection"),
        ),
      ).toBe(true);
    });

    it("generates correct union types for enums", () => {
      const types = JSON.parse(typesOutput["microsoft.network/2021-08-01/types.json"]);

      const unionTypes = types.filter((t: any) => t.$type === "UnionType");
      expect(unionTypes.length).toBeGreaterThan(0);

      const stringLiterals = types.filter((t: any) => t.$type === "StringLiteralType");
      const literalValues = stringLiterals.map((t: any) => t.value);

      expect(literalValues).toContain("Allow");
      expect(literalValues).toContain("Deny");
      expect(literalValues).toContain("TCP");
      expect(literalValues).toContain("UDP");
    });

    it("generates array types for rule collections", () => {
      const types = JSON.parse(typesOutput["microsoft.network/2021-08-01/types.json"]);

      const arrayTypes = types.filter((t: any) => t.$type === "ArrayType");
      expect(arrayTypes.length).toBeGreaterThan(0);
    });

    it("generates types.md", () => {
      const typesMdPath = "microsoft.network/2021-08-01/types.md";
      expect(typesOutput[typesMdPath]).toBeDefined();
      expect(typesOutput[typesMdPath]).toContain("Microsoft.Network/azureFirewalls");
    });
  });

  describe("arm-schema", () => {
    it("generates schema.json with resourceDefinitions", () => {
      const schemaPath = "microsoft.network/2021-08-01/schema.json";
      expect(bothOutput.schemaFiles[schemaPath]).toBeDefined();

      const schema = JSON.parse(bothOutput.schemaFiles[schemaPath]);
      expect(schema.resourceDefinitions).toBeDefined();

      const rgResourceKeys = Object.keys(schema.resourceDefinitions);
      expect(rgResourceKeys.length).toBeGreaterThan(0);
    });
  });
});
