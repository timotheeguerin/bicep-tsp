import "@typespec/rest";
import "@typespec/http";
import "@azure-tools/typespec-azure-resource-manager";
import "@azure-tools/typespec-azure-core";

using TypeSpec.Rest;
using TypeSpec.Http;
using Azure.ResourceManager;
using Azure.Core;
using Azure.ResourceManager.Foundations;

namespace Microsoft.Network;

/**
 * The current provisioning state.
 */
union ProvisioningState {
  string,

  /**
   * Succeeded
   */
  Succeeded: "Succeeded",

  /**
   * Updating
   */
  Updating: "Updating",

  /**
   * Deleting
   */
  Deleting: "Deleting",

  /**
   * Failed
   */
  Failed: "Failed",
}

/**
 * The operation mode for Threat Intel.
 */
union AzureFirewallThreatIntelMode {
  string,

  /**
   * Alert
   */
  Alert: "Alert",

  /**
   * Deny
   */
  Deny: "Deny",

  /**
   * Off
   */
  Off: "Off",
}

/**
 * Possible state values.
 */
union FirewallPolicyIntrusionDetectionStateType {
  string,

  /**
   * Off
   */
  Off: "Off",

  /**
   * Alert
   */
  Alert: "Alert",

  /**
   * Deny
   */
  Deny: "Deny",
}

/**
 * Possible intrusion detection bypass traffic protocols.
 */
union FirewallPolicyIntrusionDetectionProtocol {
  string,

  /**
   * TCP
   */
  TCP: "TCP",

  /**
   * UDP
   */
  UDP: "UDP",

  /**
   * ICMP
   */
  ICMP: "ICMP",

  /**
   * ANY
   */
  ANY: "ANY",
}

/**
 * Tier of Firewall Policy.
 */
union FirewallPolicySkuTier {
  string,

  /**
   * Standard
   */
  Standard: "Standard",

  /**
   * Premium
   */
  Premium: "Premium",

  /**
   * Basic
   */
  Basic: "Basic",
}

/**
 * The type of the rule collection.
 */
union FirewallPolicyRuleCollectionType {
  string,

  /**
   * FirewallPolicyNatRuleCollection
   */
  FirewallPolicyNatRuleCollection: "FirewallPolicyNatRuleCollection",

  /**
   * FirewallPolicyFilterRuleCollection
   */
  FirewallPolicyFilterRuleCollection: "FirewallPolicyFilterRuleCollection",
}

/**
 * Describes if results should be in ascending/descending order
 */
union FirewallPolicyIdpsQuerySortOrder {
  string,

  /**
   * Ascending
   */
  Ascending: "Ascending",

  /**
   * Descending
   */
  Descending: "Descending",
}

/**
 * The action type of a rule.
 */
union FirewallPolicyNatRuleCollectionActionType {
  string,

  /**
   * DNAT
   */
  DNAT: "DNAT",
}

/**
 * Rule Type.
 */
union FirewallPolicyRuleType {
  string,

  /**
   * ApplicationRule
   */
  ApplicationRule: "ApplicationRule",

  /**
   * NetworkRule
   */
  NetworkRule: "NetworkRule",

  /**
   * NatRule
   */
  NatRule: "NatRule",
}

/**
 * The action type of a rule.
 */
union FirewallPolicyFilterRuleCollectionActionType {
  string,

  /**
   * Allow
   */
  Allow: "Allow",

  /**
   * Deny
   */
  Deny: "Deny",
}

/**
 * The application protocol type of a Rule.
 */
union FirewallPolicyRuleApplicationProtocolType {
  string,

  /**
   * Http
   */
  Http: "Http",

  /**
   * Https
   */
  Https: "Https",
}

/**
 * The Network protocol of a Rule.
 */
union FirewallPolicyRuleNetworkProtocol {
  string,

  /**
   * TCP
   */
  TCP: "TCP",

  /**
   * UDP
   */
  UDP: "UDP",

  /**
   * Any
   */
  Any: "Any",

  /**
   * ICMP
   */
  ICMP: "ICMP",
}

/**
 * The type of identity used for the resource. The type 'SystemAssigned, UserAssigned' includes both an implicitly created identity and a set of user assigned identities. The type 'None' will remove any identities from the virtual machine.
 */
enum ResourceIdentityType {
  /**
   * SystemAssigned
   */
  SystemAssigned,

  /**
   * UserAssigned
   */
  UserAssigned,

  /**
   * SystemAssigned, UserAssigned
   */
  `SystemAssigned, UserAssigned`,

  /**
   * None
   */
  None,
}

/**
 * The current mode enforced, 0 - Disabled, 1 - Alert, 2 -Deny
 */
enum FirewallPolicyIdpsSignatureMode {
  /**
   * 0
   */
  `0`: 0,

  /**
   * 1
   */
  `1`: 1,

  /**
   * 2
   */
  `2`: 2,
}

/**
 * Describes the severity of signature: 1 - Low, 2 - Medium, 3 - High
 */
enum FirewallPolicyIdpsSignatureSeverity {
  /**
   * 1
   */
  `1`: 1,

  /**
   * 2
   */
  `2`: 2,

  /**
   * 3
   */
  `3`: 3,
}

/**
 * Describes in which direction signature is being enforced: 0 - Inbound, 1 - OutBound, 2 - Bidirectional
 */
enum FirewallPolicyIdpsSignatureDirection {
  /**
   * 0
   */
  `0`: 0,

  /**
   * 1
   */
  `1`: 1,

  /**
   * 2
   */
  `2`: 2,
}

/**
 * An error response from the service.
 */
@error
model CloudError {
  /**
   * Cloud error body.
   */
  error?: CloudErrorBody;
}

/**
 * An error response from the service.
 */
model CloudErrorBody {
  /**
   * An identifier for the error. Codes are invariant and are intended to be consumed programmatically.
   */
  code?: string;

  /**
   * A message describing the error, intended to be suitable for display in a user interface.
   */
  message?: string;

  /**
   * The target of the particular error. For example, the name of the property in error.
   */
  target?: string;

  /**
   * A list of additional details about the error.
   */
  details?: CloudErrorBody[];
}

/**
 * Firewall Policy definition.
 */
model FirewallPolicyPropertiesFormat {
  /**
   * List of references to FirewallPolicyRuleCollectionGroups.
   */
  @visibility(Lifecycle.Read)
  ruleCollectionGroups?: SubResource[];

  /**
   * The provisioning state of the firewall policy resource.
   */
  @visibility(Lifecycle.Read)
  provisioningState?: ProvisioningState;

  /**
   * The parent firewall policy from which rules are inherited.
   */
  basePolicy?: SubResource;

  /**
   * List of references to Azure Firewalls that this Firewall Policy is associated with.
   */
  @visibility(Lifecycle.Read)
  firewalls?: SubResource[];

  /**
   * List of references to Child Firewall Policies.
   */
  @visibility(Lifecycle.Read)
  childPolicies?: SubResource[];

  /**
   * The operation mode for Threat Intelligence.
   */
  threatIntelMode?: AzureFirewallThreatIntelMode;

  /**
   * ThreatIntel Whitelist for Firewall Policy.
   */
  threatIntelWhitelist?: FirewallPolicyThreatIntelWhitelist;

  /**
   * Insights on Firewall Policy.
   */
  insights?: FirewallPolicyInsights;

  /**
   * The private IP addresses/IP ranges to which traffic will not be SNAT.
   */
  snat?: FirewallPolicySnat;

  /**
   * SQL Settings definition.
   */
  sql?: FirewallPolicySQL;

  /**
   * DNS Proxy Settings definition.
   */
  dnsSettings?: DnsSettings;

  /**
   * Explicit Proxy Settings definition.
   */
  explicitProxySettings?: ExplicitProxySettings;

  /**
   * The configuration for Intrusion detection.
   */
  intrusionDetection?: FirewallPolicyIntrusionDetection;

  /**
   * TLS Configuration definition.
   */
  transportSecurity?: FirewallPolicyTransportSecurity;

  /**
   * The Firewall Policy SKU.
   */
  sku?: FirewallPolicySku;
}

/**
 * Reference to another subresource.
 */
model SubResource {
  /**
   * Resource ID.
   */
  id?: string;
}

/**
 * ThreatIntel Whitelist for Firewall Policy.
 */
model FirewallPolicyThreatIntelWhitelist {
  /**
   * List of IP addresses for the ThreatIntel Whitelist.
   */
  ipAddresses?: string[];

  /**
   * List of FQDNs for the ThreatIntel Whitelist.
   */
  fqdns?: string[];
}

/**
 * Firewall Policy Insights.
 */
model FirewallPolicyInsights {
  /**
   * A flag to indicate if the insights are enabled on the policy.
   */
  isEnabled?: boolean;

  /**
   * Number of days the insights should be enabled on the policy.
   */
  retentionDays?: int32;

  /**
   * Workspaces needed to configure the Firewall Policy Insights.
   */
  logAnalyticsResources?: FirewallPolicyLogAnalyticsResources;
}

/**
 * Log Analytics Resources for Firewall Policy Insights.
 */
model FirewallPolicyLogAnalyticsResources {
  /**
   * List of workspaces for Firewall Policy Insights.
   */
  @identifiers(#[])
  workspaces?: FirewallPolicyLogAnalyticsWorkspace[];

  /**
   * The default workspace Id for Firewall Policy Insights.
   */
  defaultWorkspaceId?: SubResource;
}

/**
 * Log Analytics Workspace for Firewall Policy Insights.
 */
model FirewallPolicyLogAnalyticsWorkspace {
  /**
   * Region to configure the Workspace.
   */
  region?: string;

  /**
   * The workspace Id for Firewall Policy Insights.
   */
  workspaceId?: SubResource;
}

/**
 * The private IP addresses/IP ranges to which traffic will not be SNAT.
 */
model FirewallPolicySnat {
  /**
   * List of private IP addresses/IP address ranges to not be SNAT.
   */
  privateRanges?: string[];
}

/**
 * SQL Settings in Firewall Policy.
 */
model FirewallPolicySQL {
  /**
   * A flag to indicate if SQL Redirect traffic filtering is enabled. Turning on the flag requires no rule using port 11000-11999.
   */
  allowSqlRedirect?: boolean;
}

/**
 * DNS Proxy Settings in Firewall Policy.
 */
model DnsSettings {
  /**
   * List of Custom DNS Servers.
   */
  servers?: string[];

  /**
   * Enable DNS Proxy on Firewalls attached to the Firewall Policy.
   */
  enableProxy?: boolean;

  /**
   * FQDNs in Network Rules are supported when set to true.
   */
  requireProxyForNetworkRules?: boolean;
}

/**
 * Explicit Proxy Settings in Firewall Policy.
 */
model ExplicitProxySettings {
  /**
   * When set to true, explicit proxy mode is enabled.
   */
  enableExplicitProxy?: boolean;

  /**
   * Port number for explicit proxy http protocol, cannot be greater than 64000.
   */
  @maxValue(64000)
  httpPort?: int32;

  /**
   * Port number for explicit proxy https protocol, cannot be greater than 64000.
   */
  @maxValue(64000)
  httpsPort?: int32;

  /**
   * Port number for firewall to serve PAC file.
   */
  @maxValue(64000)
  pacFilePort?: int32;

  /**
   * SAS URL for PAC file.
   */
  pacFile?: string;
}

/**
 * Configuration for intrusion detection mode and rules.
 */
model FirewallPolicyIntrusionDetection {
  /**
   * Intrusion detection general state.
   */
  mode?: FirewallPolicyIntrusionDetectionStateType;

  /**
   * Intrusion detection configuration properties.
   */
  configuration?: FirewallPolicyIntrusionDetectionConfiguration;
}

/**
 * The operation for configuring intrusion detection.
 */
model FirewallPolicyIntrusionDetectionConfiguration {
  /**
   * List of specific signatures states.
   */
  signatureOverrides?: FirewallPolicyIntrusionDetectionSignatureSpecification[];

  /**
   * List of rules for traffic to bypass.
   */
  @identifiers(#[])
  bypassTrafficSettings?: FirewallPolicyIntrusionDetectionBypassTrafficSpecifications[];

  /**
   * IDPS Private IP address ranges are used to identify traffic direction (i.e. inbound, outbound, etc.). By default, only ranges defined by IANA RFC 1918 are considered private IP addresses. To modify default ranges, specify your Private IP address ranges with this property
   */
  @identifiers(#[])
  privateRanges?: string[];
}

/**
 * Intrusion detection signatures specification states.
 */
model FirewallPolicyIntrusionDetectionSignatureSpecification {
  /**
   * Signature id.
   */
  id?: string;

  /**
   * The signature state.
   */
  mode?: FirewallPolicyIntrusionDetectionStateType;
}

/**
 * Intrusion detection bypass traffic specification.
 */
model FirewallPolicyIntrusionDetectionBypassTrafficSpecifications {
  /**
   * Name of the bypass traffic rule.
   */
  name?: string;

  /**
   * Description of the bypass traffic rule.
   */
  description?: string;

  /**
   * The rule bypass protocol.
   */
  protocol?: FirewallPolicyIntrusionDetectionProtocol;

  /**
   * List of source IP addresses or ranges for this rule.
   */
  sourceAddresses?: string[];

  /**
   * List of destination IP addresses or ranges for this rule.
   */
  destinationAddresses?: string[];

  /**
   * List of destination ports or ranges.
   */
  destinationPorts?: string[];

  /**
   * List of source IpGroups for this rule.
   */
  sourceIpGroups?: string[];

  /**
   * List of destination IpGroups for this rule.
   */
  destinationIpGroups?: string[];
}

/**
 * Configuration needed to perform TLS termination & initiation.
 */
model FirewallPolicyTransportSecurity {
  /**
   * The CA used for intermediate CA generation.
   */
  certificateAuthority?: FirewallPolicyCertificateAuthority;
}

/**
 * Trusted Root certificates properties for tls.
 */
model FirewallPolicyCertificateAuthority {
  /**
   * Secret Id of (base-64 encoded unencrypted pfx) 'Secret' or 'Certificate' object stored in KeyVault.
   */
  keyVaultSecretId?: string;

  /**
   * Name of the CA certificate.
   */
  name?: string;
}

/**
 * SKU of Firewall policy.
 */
model FirewallPolicySku {
  /**
   * Tier of Firewall Policy.
   */
  tier?: FirewallPolicySkuTier;
}

/**
 * Identity for the resource.
 */
model ManagedServiceIdentity {
  /**
   * The principal id of the system assigned identity. This property will only be provided for a system assigned identity.
   */
  @visibility(Lifecycle.Read)
  principalId?: string;

  /**
   * The tenant id of the system assigned identity. This property will only be provided for a system assigned identity.
   */
  @visibility(Lifecycle.Read)
  tenantId?: string;

  /**
   * The type of identity used for the resource. The type 'SystemAssigned, UserAssigned' includes both an implicitly created identity and a set of user assigned identities. The type 'None' will remove any identities from the virtual machine.
   */
  type?: ResourceIdentityType;

  /**
   * The list of user identities associated with resource. The user identity dictionary key references will be ARM resource ids in the form: '/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ManagedIdentity/userAssignedIdentities/{identityName}'.
   */
  userAssignedIdentities?: Record<Components1Jq1T4ISchemasManagedserviceidentityPropertiesUserassignedidentitiesAdditionalproperties>;
}

model Components1Jq1T4ISchemasManagedserviceidentityPropertiesUserassignedidentitiesAdditionalproperties {
  /**
   * The principal id of user assigned identity.
   */
  @visibility(Lifecycle.Read)
  principalId?: string;

  /**
   * The client id of user assigned identity.
   */
  @visibility(Lifecycle.Read)
  clientId?: string;
}

/**
 * Common resource representation.
 */
model Resource {
  /**
   * Resource ID.
   */
  id?: string;

  /**
   * Resource name.
   */
  @visibility(Lifecycle.Read)
  name?: string;

  /**
   * Resource type.
   */
  @visibility(Lifecycle.Read)
  type?: string;

  /**
   * Resource location.
   */
  location?: string;

  /**
   * Resource tags.
   */
  tags?: Record<string>;
}

/**
 * Tags object for patch operations.
 */
model TagsObject {
  /**
   * Resource tags.
   */
  tags?: Record<string>;
}

/**
 * Properties of the rule collection group.
 */
model FirewallPolicyRuleCollectionGroupProperties {
  /**
   * Priority of the Firewall Policy Rule Collection Group resource.
   */
  @maxValue(65000)
  @minValue(100)
  priority?: int32;

  /**
   * Group of Firewall Policy rule collections.
   */
  @identifiers(#[])
  ruleCollections?: FirewallPolicyRuleCollection[];

  /**
   * The provisioning state of the firewall policy rule collection group resource.
   */
  @visibility(Lifecycle.Read)
  provisioningState?: ProvisioningState;
}

/**
 * Properties of the rule collection.
 */
@discriminator("ruleCollectionType")
model FirewallPolicyRuleCollection {
  /**
   * The type of the rule collection.
   */
  ruleCollectionType: FirewallPolicyRuleCollectionType;

  /**
   * The name of the rule collection.
   */
  name?: string;

  /**
   * Priority of the Firewall Policy Rule Collection resource.
   */
  @maxValue(65000)
  @minValue(100)
  priority?: int32;
}

/**
 * Will describe the query to run against the IDPS signatures DB
 */
model IdpsQueryObject {
  /**
   * Contain all filters names and values
   */
  filters?: FilterItems[];

  /**
   * Search term in all columns
   */
  search?: string;

  /**
   * Column to sort response by
   */
  orderBy?: OrderBy;

  /**
   * The number of the results to return in each page
   */
  @maxValue(1000)
  @minValue(1)
  resultsPerPage?: int32;

  /**
   * The number of records matching the filter to skip
   */
  skip?: int32;
}

/**
 * Will contain the filter name and values to operate on
 */
model FilterItems {
  /**
   * The name of the field we would like to filter
   */
  field?: string;

  /**
   * List of values to filter the current field by
   */
  values?: string[];
}

/**
 * Describes a column to sort
 */
model OrderBy {
  /**
   * Describes the actual column name to sort by
   */
  field?: string;

  /**
   * Describes if results should be in ascending/descending order
   */
  order?: FirewallPolicyIdpsQuerySortOrder;
}

/**
 * Query result
 */
model QueryResults {
  /**
   * Number of total records matching the query.
   */
  matchingRecordsCount?: int64;

  /**
   * Array containing the results of the query
   */
  @identifiers(#[])
  signatures?: SingleQueryResult[];
}

model SingleQueryResult {
  /**
   * The ID of the signature
   */
  signatureId?: int32;

  /**
   * The current mode enforced, 0 - Disabled, 1 - Alert, 2 -Deny
   */
  mode?: FirewallPolicyIdpsSignatureMode;

  /**
   * Describes the severity of signature: 1 - Low, 2 - Medium, 3 - High
   */
  severity?: FirewallPolicyIdpsSignatureSeverity;

  /**
   * Describes in which direction signature is being enforced: 0 - Inbound, 1 - OutBound, 2 - Bidirectional
   */
  direction?: FirewallPolicyIdpsSignatureDirection;

  /**
   * Describes the groups the signature belongs to
   */
  group?: string;

  /**
   * Describes what is the signature enforces
   */
  description?: string;

  /**
   * Describes the protocol the signatures is being enforced in
   */
  protocol?: string;

  /**
   * Describes the list of source ports related to this signature
   */
  sourcePorts?: string[];

  /**
   * Describes the list of destination ports related to this signature
   */
  destinationPorts?: string[];

  /**
   * Describes the last updated time of the signature (provided from 3rd party vendor)
   */
  lastUpdated?: string;

  /**
   * Describes if this override is inherited from base policy or not
   */
  inheritedFromParentPolicy?: boolean;
}

/**
 * Will contain the properties of the resource (the actual signature overrides)
 */
model SignaturesOverridesProperties {
  /**
   * Dictionary of <string>
   */
  signatures?: Record<string>;
}

/**
 * Describes the filter values possibles for a given column
 */
model SignatureOverridesFilterValuesQuery {
  /**
   * Describes the name of the column which values will be returned
   */
  filterName?: string;
}

/**
 * Describes the list of all possible values for a specific filter value
 */
model SignatureOverridesFilterValuesResponse {
  /**
   * Describes the possible values
   */
  filterValues?: string[];
}

/**
 * Describes an object containing an array with a single item
 */
model SignaturesOverridesList {
  /**
   * Describes a list consisting exactly one item describing the policy's signature override status
   */
  @pageItems
  value?: SignaturesOverrides[];
}

/**
 * Firewall Policy NAT Rule Collection.
 */
model FirewallPolicyNatRuleCollection extends FirewallPolicyRuleCollection {
  /**
   * The action type of a Nat rule collection.
   */
  action?: FirewallPolicyNatRuleCollectionAction;

  /**
   * List of rules included in a rule collection.
   */
  @identifiers(#[])
  rules?: FirewallPolicyRule[];

  /**
   * The type of the rule collection.
   */
  ruleCollectionType: "FirewallPolicyNatRuleCollection";
}

/**
 * Properties of the FirewallPolicyNatRuleCollectionAction.
 */
model FirewallPolicyNatRuleCollectionAction {
  /**
   * The type of action.
   */
  type?: FirewallPolicyNatRuleCollectionActionType;
}

/**
 * Properties of a rule.
 */
@discriminator("ruleType")
model FirewallPolicyRule {
  /**
   * Name of the rule.
   */
  name?: string;

  /**
   * Description of the rule.
   */
  description?: string;

  /**
   * Rule Type.
   */
  ruleType: FirewallPolicyRuleType;
}

/**
 * Firewall Policy Filter Rule Collection.
 */
model FirewallPolicyFilterRuleCollection extends FirewallPolicyRuleCollection {
  /**
   * The action type of a Filter rule collection.
   */
  action?: FirewallPolicyFilterRuleCollectionAction;

  /**
   * List of rules included in a rule collection.
   */
  @identifiers(#[])
  rules?: FirewallPolicyRule[];

  /**
   * The type of the rule collection.
   */
  ruleCollectionType: "FirewallPolicyFilterRuleCollection";
}

/**
 * Properties of the FirewallPolicyFilterRuleCollectionAction.
 */
model FirewallPolicyFilterRuleCollectionAction {
  /**
   * The type of action.
   */
  type?: FirewallPolicyFilterRuleCollectionActionType;
}

/**
 * Rule of type application.
 */
model ApplicationRule extends FirewallPolicyRule {
  /**
   * List of source IP addresses for this rule.
   */
  @identifiers(#[])
  sourceAddresses?: string[];

  /**
   * List of destination IP addresses or Service Tags.
   */
  @identifiers(#[])
  destinationAddresses?: string[];

  /**
   * Array of Application Protocols.
   */
  @identifiers(#[])
  protocols?: FirewallPolicyRuleApplicationProtocol[];

  /**
   * List of FQDNs for this rule.
   */
  @identifiers(#[])
  targetFqdns?: string[];

  /**
   * List of Urls for this rule condition.
   */
  @identifiers(#[])
  targetUrls?: string[];

  /**
   * List of FQDN Tags for this rule.
   */
  @identifiers(#[])
  fqdnTags?: string[];

  /**
   * List of source IpGroups for this rule.
   */
  @identifiers(#[])
  sourceIpGroups?: string[];

  /**
   * Terminate TLS connections for this rule.
   */
  terminateTLS?: boolean;

  /**
   * List of destination azure web categories.
   */
  @identifiers(#[])
  webCategories?: string[];

  /**
   * Rule Type.
   */
  ruleType: "ApplicationRule";
}

/**
 * Properties of the application rule protocol.
 */
model FirewallPolicyRuleApplicationProtocol {
  /**
   * Protocol type.
   */
  protocolType?: FirewallPolicyRuleApplicationProtocolType;

  /**
   * Port number for the protocol, cannot be greater than 64000.
   */
  @maxValue(64000)
  port?: int32;
}

/**
 * Rule of type nat.
 */
model NatRule extends FirewallPolicyRule {
  /**
   * Array of FirewallPolicyRuleNetworkProtocols.
   */
  ipProtocols?: FirewallPolicyRuleNetworkProtocol[];

  /**
   * List of source IP addresses for this rule.
   */
  sourceAddresses?: string[];

  /**
   * List of destination IP addresses or Service Tags.
   */
  destinationAddresses?: string[];

  /**
   * List of destination ports.
   */
  destinationPorts?: string[];

  /**
   * The translated address for this NAT rule.
   */
  translatedAddress?: string;

  /**
   * The translated port for this NAT rule.
   */
  translatedPort?: string;

  /**
   * List of source IpGroups for this rule.
   */
  sourceIpGroups?: string[];

  /**
   * The translated FQDN for this NAT rule.
   */
  translatedFqdn?: string;

  /**
   * Rule Type.
   */
  ruleType: "NatRule";
}

/**
 * Rule of type network.
 */
model NetworkRule extends FirewallPolicyRule {
  /**
   * Array of FirewallPolicyRuleNetworkProtocols.
   */
  ipProtocols?: FirewallPolicyRuleNetworkProtocol[];

  /**
   * List of source IP addresses for this rule.
   */
  sourceAddresses?: string[];

  /**
   * List of destination IP addresses or Service Tags.
   */
  destinationAddresses?: string[];

  /**
   * List of destination ports.
   */
  destinationPorts?: string[];

  /**
   * List of source IpGroups for this rule.
   */
  sourceIpGroups?: string[];

  /**
   * List of destination IpGroups for this rule.
   */
  destinationIpGroups?: string[];

  /**
   * List of destination FQDNs.
   */
  destinationFqdns?: string[];

  /**
   * Rule Type.
   */
  ruleType: "NetworkRule";
}
