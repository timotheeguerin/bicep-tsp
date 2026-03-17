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

@armProviderNamespace
@service(#{ title: "Test.Rp1 spec" })
@versioned(Versions)
namespace Test.Rp1;

enum Versions {
  @useDependency(Azure.ResourceManager.CommonTypes.Versions.v5)
  v2021_10_31: "2021-10-31",
}

// --- String enum used by testType1 properties ---
union StringEnum {
  string,
  Foo: "Foo",
  Bar: "Bar",
}

// --- Encryption properties (mirroring common-types encryptionProperties) ---
model EncryptionProperties {
  @doc("Indicates whether or not the encryption is enabled for container registry.")
  status?: "enabled" | "disabled";

  @doc("Key vault properties.")
  keyVaultProperties?: KeyVaultProperties;
}

model KeyVaultProperties {
  @doc("Key vault uri to access the encryption key.")
  keyIdentifier?: string;

  @doc("The client ID of the identity which will be used to access key vault.")
  identity?: string;
}

// --- LocationData (mirroring common-types locationData) ---
model LocationData {
  @doc("A canonical name for the geographic or physical location.")
  name: string;

  @doc("The city or locality where the resource is located.")
  city?: string;

  @doc("The district, state, or province where the resource is located.")
  district?: string;

  @doc("The country or region where the resource is located.")
  countryOrRegion?: string;
}

// =============================================
// testType1 — basic tracked resource (RG scope)
// =============================================
model TestType1 is TrackedResource<TestType1Properties> {
  @doc("The name of the resource")
  @key("typeName")
  @segment("testType1")
  @path
  @minLength(1)
  @maxLength(12)
  @pattern("^[a-z][a-z0-9]*$")
  name: string;
}

model TestType1Properties {
  basicString?: string;
  stringEnum?: StringEnum;
  skuTier?: string;
  encryptionProperties?: EncryptionProperties;
  @secret
  password?: string;
  uuidProperty?: string;
  @visibility(Lifecycle.Read)
  locationData?: LocationData;
  @visibility(Lifecycle.Read)
  base64EncodedBytes?: string;
  @visibility(Lifecycle.Read)
  binaryBuffer?: string;
  @visibility(Lifecycle.Read)
  subnetId?: string;
  @visibility(Lifecycle.Read)
  percentageProperty?: int32;
}

// --- Resource actions (listFoos, listArrayOfFoos) ---
model FoosRequest {
  someString: string;
  locationData?: LocationData;
}

model FoosResponse {
  someString?: string;
}

@armResourceOperations
interface TestType1Operations {
  get is ArmResourceRead<TestType1>;
  createOrUpdate is ArmResourceCreateOrReplaceSync<TestType1>;
  listFoos is ArmResourceActionSync<TestType1, FoosRequest, FoosResponse>;
  listArrayOfFoos is ArmResourceActionSync<TestType1, {}, FoosResponse[]>;
}

// =============================================
// readOnlyTestType — GET only (no PUT)
// =============================================
model ReadOnlyTestType is TrackedResource<ReadOnlyTestTypeProperties> {
  @doc("The name of the resource")
  @key("typeName")
  @segment("readOnlyTestType")
  @path
  name: string;
}

model ReadOnlyTestTypeProperties {
  plan?: string;
}

@armResourceOperations
interface ReadOnlyTestTypeOperations {
  get is ArmResourceRead<ReadOnlyTestType>;
}

// =============================================
// discriminatedUnionTestType — polymorphic properties
// =============================================
model DiscriminatedUnionTestType is TrackedResource<DiscriminatedUnionTestTypeProperties> {
  @doc("The name of the resource")
  @key("typeName")
  @segment("discriminatedUnionTestType")
  @path
  name: string;
}

@discriminator("type")
model DiscriminatedUnionTestTypeProperties {
  foo?: string;
  bar?: string;
}

model DiscriminatedUnionTestTypePropertiesBranchWithInheritedProps extends DiscriminatedUnionTestTypeProperties {
  type: "inherited";
  baz?: string;
  quux?: string;
}

model DiscriminatedUnionTestTypePropertiesBranchWithAllInlineProps extends DiscriminatedUnionTestTypeProperties {
  type: "inline";
  fizz?: string;
  buzz?: string;
  pop?: string;
}

// Note: In Swagger, this variant overrides foo:string with foo:int32.
// TypeSpec doesn't allow property type overrides in derived models,
// so we use a different additional property name instead.
model DiscriminatedUnionTestTypePropertiesBranchWithOverride extends DiscriminatedUnionTestTypeProperties {
  type: "override";
  fooOverride?: int32;
}

@armResourceOperations
interface DiscriminatedUnionTestTypeOperations {
  get is ArmResourceRead<DiscriminatedUnionTestType>;
  createOrUpdate is ArmResourceCreateOrReplaceSync<DiscriminatedUnionTestType>;
}

// =============================================
// writeOnlyTestType — PUT only (no GET)
// =============================================
model WriteOnlyTestType is TrackedResource<WriteOnlyTestTypeProperties> {
  @doc("The name of the resource")
  @key("typeName")
  @segment("writeOnlyTestType")
  @path
  name: string;
}

model WriteOnlyTestTypeProperties {
  basicString?: string;
  stringEnum?: StringEnum;
  skuTier?: string;
  encryptionProperties?: EncryptionProperties;
  @secret
  password?: string;
  uuidProperty?: string;
}

@armResourceOperations
interface WriteOnlyTestTypeOperations {
  createOrUpdate is ArmResourceCreateOrReplaceSync<WriteOnlyTestType>;
}

// =============================================
// tenantScopeType — tenant scope
// =============================================
@tenantResource
model TenantScopeType is ProxyResource<TenantScopeTypeProperties> {
  @doc("The name of the resource")
  @key("typeName")
  @segment("tenantScopeType")
  @path
  name: string;
}

model TenantScopeTypeProperties {}

@armResourceOperations
interface TenantScopeTypeOperations {
  get is ArmResourceRead<TenantScopeType>;
  createOrUpdate is ArmResourceCreateOrReplaceSync<TenantScopeType>;
}

// =============================================
// subscriptionScopeType — subscription scope
// =============================================
@subscriptionResource
model SubscriptionScopeType is ProxyResource<SubscriptionScopeTypeProperties> {
  @doc("The name of the resource")
  @key("typeName")
  @segment("subscriptionScopeType")
  @path
  name: string;
}

model SubscriptionScopeTypeProperties {}

@armResourceOperations
interface SubscriptionScopeTypeOperations {
  get is ArmResourceRead<SubscriptionScopeType>;
  createOrUpdate is ArmResourceCreateOrReplaceSync<SubscriptionScopeType>;
}
