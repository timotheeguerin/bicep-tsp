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

@armProviderNamespace("Microsoft.StandbyPool")
@service(#{ title: "Microsoft.StandbyPool" })
@versioned(Microsoft.StandbyPool.Versions)
namespace Microsoft.StandbyPool;

@doc("Supported API Versions for Microsoft.StandbyPool")
enum Versions {
  @doc("API Version 2024-03-01.")
  @armCommonTypesVersion(Azure.ResourceManager.CommonTypes.Versions.v5)
  `2024-03-01`,
}

interface Operations extends Azure.ResourceManager.Operations {}

@doc("Provisioning state")
@lroStatus
union ProvisioningState {
  string,
  ResourceProvisioningState,

  @doc("Resource is being deleted.")
  Deleting: "Deleting",
}

// ========== Standby Virtual Machine Pool ==========

@doc("A StandbyVirtualMachinePoolResource.")
model StandbyVirtualMachinePoolResource
  is TrackedResource<StandbyVirtualMachinePoolResourceProperties> {
  @pattern("^[a-zA-Z0-9-]{3,24}$")
  @key("standbyVirtualMachinePoolName")
  @segment("standbyVirtualMachinePools")
  @visibility(Lifecycle.Read)
  @doc("Name of the standby virtual machine pool")
  @path
  name: string;
}

@doc("Details of the StandbyVirtualMachinePool.")
model StandbyVirtualMachinePoolResourceProperties {
  @doc("Specifies the elasticity profile of the standby virtual machine pools.")
  elasticityProfile?: StandbyVirtualMachinePoolElasticityProfile;

  @doc("Specifies the desired state of virtual machines in the pool.")
  virtualMachineState: VirtualMachineState;

  @doc("Specifies the fully qualified resource ID of a virtual machine scale set the pool is attached to.")
  attachedVirtualMachineScaleSetId?: armResourceIdentifier<[
    {
      type: "Microsoft.Compute/virtualMachineScaleSet";
    }
  ]>;

  @doc("The status of the last operation.")
  @visibility(Lifecycle.Read)
  provisioningState?: ProvisioningState;
}

@doc("State of standby virtual machines")
union VirtualMachineState {
  string,

  @doc("The virtual machine is up and running.")
  Running: "Running",

  @doc("The virtual machine has released the lease on the underlying hardware and is powered off.")
  Deallocated: "Deallocated",
}

@doc("Details of the elasticity profile.")
model StandbyVirtualMachinePoolElasticityProfile {
  @doc("Specifies the maximum number of virtual machines in the standby virtual machine pool.")
  @minValue(0)
  @maxValue(2000)
  maxReadyCapacity: int64;

  @doc("Specifies the desired minimum number of virtual machines in the standby virtual machine pool. MinReadyCapacity cannot exceed MaxReadyCapacity.")
  @minValue(0)
  @maxValue(2000)
  minReadyCapacity?: int64;
}

// ========== Standby Virtual Machine (child/read-only) ==========

@parentResource(StandbyVirtualMachinePoolResource)
model StandbyVirtualMachineResource
  is ProxyResource<StandbyVirtualMachineResourceProperties> {
  @pattern("^[_a-zA-Z0-9-]{3,64}$")
  @key("standbyVirtualMachineName")
  @segment("standbyVirtualMachines")
  @visibility(Lifecycle.Read)
  @doc("Name of the standby virtual machine")
  @path
  name: string;
}

@doc("Details of the StandbyVirtualMachine.")
model StandbyVirtualMachineResourceProperties {
  @doc("Resource id of the virtual machine.")
  virtualMachineResourceId: Azure.Core.armResourceIdentifier<[]>;

  @doc("The status of the last operation.")
  @visibility(Lifecycle.Read)
  provisioningState?: ProvisioningState;
}

// ========== Standby Container Group Pool ==========

@doc("A StandbyContainerGroupPoolResource.")
model StandbyContainerGroupPoolResource
  is TrackedResource<StandbyContainerGroupPoolResourceProperties> {
  @pattern("^[a-zA-Z0-9-]{3,24}$")
  @key("standbyContainerGroupPoolName")
  @segment("standbyContainerGroupPools")
  @visibility(Lifecycle.Read)
  @doc("Name of the standby container group pool")
  @path
  name: string;
}

@doc("Details of the StandbyContainerGroupPool.")
model StandbyContainerGroupPoolResourceProperties {
  @doc("Specifies elasticity profile of standby container group pools.")
  elasticityProfile: StandbyContainerGroupPoolElasticityProfile;

  @doc("Specifies container group properties of standby container group pools.")
  containerGroupProperties: ContainerGroupProperties;

  @doc("Specifies zones of standby container group pools.")
  zones?: string[];

  @doc("The status of the last operation.")
  @visibility(Lifecycle.Read)
  provisioningState?: ProvisioningState;
}

@doc("Specifies the elasticity profile of the standby container group pools.")
model StandbyContainerGroupPoolElasticityProfile {
  @doc("Specifies maximum number of standby container groups in the standby pool.")
  @minValue(0)
  @maxValue(2000)
  maxReadyCapacity: int64;

  @doc("Specifies refill policy of the pool.")
  refillPolicy?: RefillPolicy;
}

@doc("Details of the ContainerGroupProperties.")
model ContainerGroupProperties {
  @doc("Specifies container group profile of standby container groups.")
  containerGroupProfile: ContainerGroupProfile;

  @doc("Specifies subnet Ids for container group.")
  subnetIds?: Subnet[];
}

@doc("Details of the ContainerGroupProfile.")
model ContainerGroupProfile {
  @doc("Specifies container group profile id of standby container groups.")
  id: armResourceIdentifier<[
    {
      type: "Microsoft.ContainerInstance/containerGroupProfiles";
    }
  ]>;

  @doc("Specifies revision of container group profile.")
  revision?: int64;
}

@doc("Refill policy of standby pool")
union RefillPolicy {
  string,

  @doc("A refill policy that standby pool is automatically refilled to maintain maxReadyCapacity.")
  always: "always",
}

@doc("Subnet of container group")
model Subnet {
  @doc("Specifies ARM resource id of the subnet.")
  id: armResourceIdentifier<[
    {
      type: "Microsoft.Network/virtualNetworks/subnets";
    }
  ]>;
}

// ========== Operations ==========

@armResourceOperations
interface StandbyVirtualMachinePools {
  get is ArmResourceRead<StandbyVirtualMachinePoolResource>;
  #suppress "@azure-tools/typespec-azure-core/invalid-final-state" "MUST CHANGE ON NEXT UPDATE"
  @Azure.Core.useFinalStateVia("azure-async-operation")
  createOrUpdate is ArmResourceCreateOrUpdateAsync<
    StandbyVirtualMachinePoolResource,
    LroHeaders = Azure.Core.Foundations.RetryAfterHeader
  >;
  delete is ArmResourceDeleteWithoutOkAsync<StandbyVirtualMachinePoolResource>;
  @patch(#{ implicitOptionality: false })
  update is ArmCustomPatchSync<
    StandbyVirtualMachinePoolResource,
    Azure.ResourceManager.Foundations.ResourceUpdateModel<
      StandbyVirtualMachinePoolResource,
      StandbyVirtualMachinePoolResourceProperties
    >
  >;
  listByResourceGroup is ArmResourceListByParent<StandbyVirtualMachinePoolResource>;
  listBySubscription is ArmListBySubscription<StandbyVirtualMachinePoolResource>;
}

@armResourceOperations
interface StandbyVirtualMachines {
  get is ArmResourceRead<StandbyVirtualMachineResource>;
  listByStandbyVirtualMachinePoolResource is ArmResourceListByParent<StandbyVirtualMachineResource>;
}

@armResourceOperations
interface StandbyContainerGroupPools {
  get is ArmResourceRead<StandbyContainerGroupPoolResource>;
  #suppress "@azure-tools/typespec-azure-core/invalid-final-state" "MUST CHANGE ON NEXT UPDATE"
  @Azure.Core.useFinalStateVia("azure-async-operation")
  createOrUpdate is ArmResourceCreateOrUpdateAsync<
    StandbyContainerGroupPoolResource,
    LroHeaders = Azure.Core.Foundations.RetryAfterHeader
  >;
  delete is ArmResourceDeleteWithoutOkAsync<StandbyContainerGroupPoolResource>;
  @patch(#{ implicitOptionality: false })
  update is ArmCustomPatchSync<
    StandbyContainerGroupPoolResource,
    Azure.ResourceManager.Foundations.ResourceUpdateModel<
      StandbyContainerGroupPoolResource,
      StandbyContainerGroupPoolResourceProperties
    >
  >;
  listByResourceGroup is ArmResourceListByParent<StandbyContainerGroupPoolResource>;
  listBySubscription is ArmListBySubscription<StandbyContainerGroupPoolResource>;
}
