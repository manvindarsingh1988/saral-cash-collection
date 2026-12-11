const API_URL = import.meta.env.VITE_API_ENDPOINT;
const DOC_URL = import.meta.env.VITE_DOC_ENDPOINT;

let currentUser = null;
let accessToken = null;
let tokenExpiry = null;

async function refreshTokenIfNeeded() {
  const bufferTime = 60 * 1000; // 1 minute before expiry
  if (
    accessToken &&
    tokenExpiry &&
    new Date().getTime() > tokenExpiry - bufferTime
  ) {
    const stored = JSON.parse(sessionStorage.getItem("currentUser"));
    if (stored?.refreshToken) {
      const response = await fetch(`${API_URL}/RefreshToken`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
      });
      if (response.ok) {
        const data = await response.json();
        accessToken = data.Token;
        tokenExpiry = new Date(data.Expiry).getTime() * 1000;
        stored.Token = accessToken;
        stored.Expiry = data.Expiry;
        sessionStorage.setItem("currentUser", JSON.stringify(stored));
      } else {
        console.error("Token refresh failed");
      }
    }
  }
}

async function authorizedFetch(url, options = {}) {
  await refreshTokenIfNeeded();

  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status === 401) {
    // Clear session and throw error
    sessionStorage.removeItem("currentUser");
    accessToken = null;
    tokenExpiry = null;
    currentUser = null;
    window.location.href = "/signin";

    throw new Error("Unauthorized. Please login again.");
  }

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `Request failed with status ${response.status}: ${errorText}`
    );
  }

  return response;
}

export const apiBase = {
  signIn: async (email, password) => {
    const response = await fetch(
      `${API_URL}/Login?userId=${email}&password=${password}`
    );

    const user = await response.json();
    if (!response.ok || user?.IsFailed) {
      console.error(`Failed to login: ${response.statusText}`);
      throw new Error(user?.Message || "Login failed");
    }

    accessToken = user.Token;
    tokenExpiry = new Date(user.Expiry).getTime() * 1000;
    currentUser = user;
    sessionStorage.setItem("currentUser", JSON.stringify(user));
    return { user };
  },

  signOut: async () => {
    accessToken = null;
    tokenExpiry = null;
    currentUser = null;
    sessionStorage.removeItem("currentUser");
  },

  changePassword: async (oldPassword, newPassword) => {
    await (
      await authorizedFetch(`${API_URL}/ChangePassword`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          oldPassword,
          newPassword,
        }),
      })
    ).json();
  },

  updateMasterCashierName: async (userId, firstName, middleName, lastName) =>
    await (
      await authorizedFetch(`${API_URL}/UpdateMasterCashierName`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, firstName, middleName, lastName }),
      })
    ).json(),

  getCurrentUser: () => {
    if (!currentUser) {
      const stored = sessionStorage.getItem("currentUser");
      if (stored) {
        currentUser = JSON.parse(stored);
        accessToken = currentUser.Token;
        tokenExpiry = new Date().getTime() + currentUser.Expiry * 1000;
      }
    }
    return currentUser;
  },

  getMasterData: async () =>
    await (await authorizedFetch(`${API_URL}/GetMasterData`)).json(),
  getMappedUsersByCollectorId: async (id) =>
    await (
      await authorizedFetch(
        `${API_URL}/GetMappedUsersByCollectorId?userId=${id}`
      )
    ).json(),
  getRetailUsers: async () =>
    await (await authorizedFetch(`${API_URL}/GetRetailerUsers`)).json(),
  getCollectors: async () =>
    await (await authorizedFetch(`${API_URL}/GetCollectorUsers`)).json(),
  getMarketLocations: async () =>
    await (await authorizedFetch(`${API_URL}/GetMarketLocations`)).json(),
  saveMarketLocation: async (data) =>
    await (
      await authorizedFetch(`${API_URL}/SaveMarketLocation`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
    ).json(),
  deleteMarketLocation: async (id) =>
    await (
      await authorizedFetch(`${API_URL}/DeleteMarketLocation`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      })
    ).json(),
  getUserMarketLocations: async (userId) =>
    await (
      await authorizedFetch(
        `${API_URL}/GetUserMarketLocations?userId=${encodeURIComponent(userId)}`
      )
    ).json(),
  saveUserMarketLocations: async (userId, marketLocationIds) =>
    await (
      await authorizedFetch(`${API_URL}/SaveUserMarketLocations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, marketLocationIds }),
      })
    ).json(),
  moveRetailersByMarketLocation: async (marketLocationId, collectorId, replaceExistingMapping = false) =>
    await (
      await authorizedFetch(`${API_URL}/MoveRetailersByMarketLocation`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ marketLocationId, collectorId, replaceExistingMapping }),
      })
    ).json(),
  getCashiers: async () =>
    await (await authorizedFetch(`${API_URL}/GetCashierUsers`)).json(),
  getZoneManagers: async () =>
    await (await authorizedFetch(`${API_URL}/GetZMUsers`)).json(),
  getMappedUsers: async (id) =>
    await (await authorizedFetch(`${API_URL}/GetMappedUsers?userId=${id}`)).json(),
  getMappedCollectorsByRetailerId: async (id) =>
    await (
      await authorizedFetch(
        `${API_URL}/GetMappedCollectorsByRetailerId?userId=${id}`
      )
    ).json(),
  getLiabilityAmountOfAllRetailers: async (id, userType) =>
    await (
      await authorizedFetch(`${API_URL}/GetLiabilityAmountOfAllRetailers?id=${id}&userType=${userType}&includeProjectionAmountBeforeXMinutes=false`)
    ).json(),
  getLiabilityAmountOfAllRetailersByDate: async (id, userType, snapshotDate) =>
    await (
      await authorizedFetch(
        `${API_URL}/GetLiabilityAmountOfAllRetailersByDate?id=${encodeURIComponent(
          id
        )}&userType=${encodeURIComponent(
          userType
        )}&snapshotDate=${encodeURIComponent(snapshotDate)}`
      )
    ).json(),
  getLiabilityAmountOfAllRetailersByCollectorId: async (id) =>
    await (
      await authorizedFetch(
        `${API_URL}/GetLiabilityAmountOfAllRetailersByCollectorId?collectorId=${id}`
      )
    ).json(),
  getLadgerInfosCreatedByCollectors: async (date) =>
    await (
      await authorizedFetch(
        `${API_URL}/GetLadgerInfosCreatedByCollectors?date=${date}`
      )
    ).json(),
  getLiabilityAmountByRetailerId: async (id) =>
    await (
      await authorizedFetch(
        `${API_URL}/GetLiabilityAmountByRetailerId?userId=${id}`
      )
    ).json(),
  getLiabilityAmountByCollectorId: async (
    id,
    loadDashboardByValuationDate = false
  ) =>
    await (
      await authorizedFetch(
        `${API_URL}/GetLiabilityAmountByCollectorId?userId=${id}&loadDashboardByValuationDate=${loadDashboardByValuationDate}`
      )
    ).json(),
  getLiabilityAmountByCashierId: async (id) =>
    await (
      await authorizedFetch(
        `${API_URL}/GetLiabilityAmountByCashierId?userId=${id}`
      )
    ).json(),
  getProjectAmountByDate: async (userId, date) =>
    await (
      await authorizedFetch(
        `${API_URL}/GetProjectAmountByDate?userId=${encodeURIComponent(
          userId
        )}&date=${encodeURIComponent(date)}`
      )
    ).json(),
  getRetailerProjectionAmountLast30Days: async (userId) =>
    await (
      await authorizedFetch(
        `${API_URL}/GetRetailerProjectionAmountLast30Days?userId=${encodeURIComponent(
          userId
        )}`
      )
    ).json(),
  getCollectorProjectionAmountLast7Days: async (userId) =>
    await (
      await authorizedFetch(
        `${API_URL}/GetCollectorProjectionAmountLast7Days?userId=${encodeURIComponent(
          userId
        )}`
      )
    ).json(),
  addLedgerInfo: async (data) =>
    await (async () => {
      const result = await (
        await authorizedFetch(`${API_URL}/AddLadgerInfo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        })
      ).json();
      if (result?.Response === false) throw new Error("Ledger could not be created. Check the retailer OTP.");
      return result;
    })(),
  updateLedgerInfo: async (data) =>
    await (async () => {
      const result = await (
        await authorizedFetch(`${API_URL}/UpdateLadgerInfo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        })
      ).json();
      if (typeof result?.Response === "string" && /^Errors:/i.test(result.Response)) throw new Error(result.Response);
      return result;
    })(),
  generateLedgerOtp: async (retailerId, collectorId) =>
    await (
      await authorizedFetch(`${API_URL}/GenerateLedgerOtp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ RetailerId: retailerId, CollectorId: collectorId }),
      })
    ).json(),
  generateLedgerApprovalOtp: async (data) =>
    await (
      await authorizedFetch(`${API_URL}/GenerateLedgerApprovalOtp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
    ).json(),
  requestLedgerOtp: async (data) =>
    await (
      await authorizedFetch(`${API_URL}/RequestLedgerOtp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
    ).json(),
  getLedgerOtpRequests: async (collectorId) =>
    await (
      await authorizedFetch(
        `${API_URL}/GetLedgerOtpRequests?collectorId=${encodeURIComponent(collectorId)}`
      )
    ).json(),
  generateLedgerOtpForRequest: async (requestId, collectorId) =>
    await (
      await authorizedFetch(`${API_URL}/GenerateLedgerOtpForRequest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ RequestId: requestId, CollectorId: collectorId }),
      })
    ).json(),
  getCollectorLedgerOtpEnabled: async (collectorId) =>
    await (
      await authorizedFetch(
        `${API_URL}/GetCollectorLedgerOtpEnabled?collectorId=${encodeURIComponent(collectorId)}`
      )
    ).json(),
  updateCollectorLedgerOtpEnabled: async (userId, enabled) =>
    await (
      await authorizedFetch(`${API_URL}/UpdateCollectorLedgerOtpEnabled`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ UserId: userId, Enabled: enabled }),
      })
    ).json(),
  deleteLedgerInfo: async (id) =>
    await (
      await authorizedFetch(`${API_URL}/DeleteLadgerInfo?id=${id}`, {
        method: "POST",
      })
    ).json(),
  getLadgerInfoByRetailerid: async (all, id, fromDate, toDate) =>
    await (
      await authorizedFetch(
        `${API_URL}/GetLadgerInfoByRetailerid?all=${all}&retailerId=${id}&fromDate=${fromDate}&toDate=${toDate}`
      )
    ).json(),
  getLedgerInfoByCollectorId: async (all, id) =>
    await (
      await authorizedFetch(
        `${API_URL}/GetLadgerInfoByCollectorId?all=${all}&collectorId=${id}`
      )
    ).json(),
  GetLadgerInfoCreatedByCashierId: async (all, id) =>
    await (
      await authorizedFetch(
        `${API_URL}/GetLadgerInfoCreatedByCashierId?all=${all}&cashierId=${id}`
      )
    ).json(),
  getLadgerInfoByRetaileridAndCollectorId: async (all, rid, cid) =>
    await (
      await authorizedFetch(
        `${API_URL}/GetLadgerInfoByRetaileridAndCollectorId?all=${all}&retailerId=${rid}&collectorId=${cid}`
      )
    ).json(),
  saveUser: async (data) =>
    await (
      await authorizedFetch(`${API_URL}/SaveUser`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
    ).json(),
  alignCollectorWithRetailerUser: async (data) =>
    await (
      await authorizedFetch(`${API_URL}/AlignCollectorWithRetailerUser`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
    ).json(),
  assignUser: async (data) =>
    await (
      await authorizedFetch(`${API_URL}/MapUser`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
    ).json(),
  getCollectorLiabilities: async (id, userType) =>
    await (await authorizedFetch(`${API_URL}/GetCollectorLiabilities?id=${id}&userType=${userType}`)).json(),
  getCashierLiabilities: async (id, userType) =>
    await (await authorizedFetch(`${API_URL}/GetCashierLiabilities?id=${id}&userType=${userType}`)).json(),
  getMasterCashierLiabilities: async () =>
    await (await authorizedFetch(`${API_URL}/GetMasterCashierLiabilities`)).json(),
  getCollectorLiabilityDetails: async (id) =>
    await (
      await authorizedFetch(
        `${API_URL}/GetCollectorLiabilityDetails?cashierId=${id}`
      )
    ).json(),
  getCashierLiabilityDetails: async (id) =>
    await (
      await authorizedFetch(
        `${API_URL}/GetCashierLiabilityDetails?cashierId=${id}`
      )
    ).json(),
  getCollectorLedgerDetails: async (id) =>
    await (
      await authorizedFetch(
        `${API_URL}/GetCollectorLedgerDetails?collectorId=${id}`
      )
    ).json(),
  getCashierLedgerDetails: async (id) =>
    await (
      await authorizedFetch(
        `${API_URL}/GetCashierLedgerDetails?cashierId=${id}`
      )
    ).json(),
  getPendingApprovals: async (all, type, fromDate, toDate, id) =>
  {
    let url = `${API_URL}/GetPendingApprovalLedgers?showAll=${all}&userType=${type}&id=${id}`;

    if (fromDate) url += `&fromDate=${fromDate}`;
    if (toDate)   url += `&toDate=${toDate}`
    return await (
      await authorizedFetch(url)
    ).json()
  },
    
  getPendingApprovalsByCollectorId: async (id, all) =>
    await (
      await authorizedFetch(
        `${API_URL}/GetPendingApprovalLedgersByCollectorId?collectorId=${id}&showAll=${all}`
      )
    ).json(),
  getUserExtendedInfo: async () =>
    await (await authorizedFetch(`${API_URL}/GetUserExtendedInfo`)).json(),
  updateIsSelfSubmitterFlag: async (id, flag) =>
    await (
      await authorizedFetch(`${API_URL}/UpdateIsSelfSubmitterFlag`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: id, isSelfSubmitter: flag }),
      })
    ).json(),
  updateIsThirdPartyFlag: async (id, flag) =>
    await (
      await authorizedFetch(`${API_URL}/UpdateIsThirdPartyFlag`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: id, isThirdParty: flag }),
      })
    ).json(),
  getLinkedCollectors: async (id) =>
    await (
      await authorizedFetch(`${API_URL}/GetLinkedCollectors?userId=${id}`)
    ).json(),
  updateOpeningBalanceData: async (id, balance, date) =>
    await (
      await authorizedFetch(`${API_URL}/UpdateOpeningBalanceData`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: id,
          openingBalance: balance,
          openingBalanceDate: date,
        }),
      })
    ).json(),
  updateRemarkData: async (id, remark) =>
    await (
      await authorizedFetch(`${API_URL}/updateRemarkData`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: id,
          remark: remark
        }),
      })
    ).json(),
  updateProjectionSnapshotMinutes: async (id, projectionSnapshotMinutes) =>
    await (
      await authorizedFetch(`${API_URL}/UpdateProjectionSnapshotMinutes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: id,
          projectionSnapshotMinutes,
        }),
      })
    ).json(),
  updateRetailerProjectionAmountByDate: async (retailerId) =>
    await (
      await authorizedFetch(`${API_URL}/UpdateRetailerProjectionAmountByDate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          retailerId,
        }),
      })
    ).json(),
  getPassword: async (id) =>
    await (await authorizedFetch(`${API_URL}/GetPassword?userId=${id}`)).json(),
  linkAllRetailersToNewCollector: async (fromId, toId) =>
    await (
      await authorizedFetch(`${API_URL}/LinkAllRetailersToNewCollector`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fromCollectorId: fromId, toCollectorId: toId }),
      })
    ).json(),
  unassignUser: async (parentId, childId) =>
    await (
      await authorizedFetch(
        `${API_URL}/DeleteDashboardUserLinking`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ParentId: parentId, ChildId: childId }),
        }
      )
    ).json(),
  getUserQRMappings: async () =>
    await (await authorizedFetch(`${API_URL}/GetUserQRMappings`)).json(),
  insertUserQRMapping: async (qrId, userId) =>
    await (
      await authorizedFetch(`${API_URL}/InsertUserQRMapping`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qrId, userId }),
      })
    ).json(),
  deleteUserQRMapping: async (qrId) =>
    await (
      await authorizedFetch(`${API_URL}/DeleteUserQRMapping`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qrId }),
      })
    ).json(),
  getAdditionalFundInfos: async (
    collectorId = "",
    retailerId = "",
    fromDate = "",
    toDate = ""
  ) => {
    const params = new URLSearchParams();
    if (collectorId) params.set("collectorId", collectorId);
    if (retailerId) params.set("retailerId", retailerId);
    if (fromDate) params.set("fromDate", fromDate);
    if (toDate) params.set("toDate", toDate);
    const query = params.toString();

    return await (
      await authorizedFetch(
        `${API_URL}/GetAdditionalFundInfos${query ? `?${query}` : ""}`
      )
    ).json();
  },
  addAdditionalFundInfo: async (data) =>
    await (
      await authorizedFetch(`${API_URL}/AddAdditionalFundInfo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
    ).json(),
  updateAdditionalFundInfo: async (data) =>
    await (
      await authorizedFetch(`${API_URL}/UpdateAdditionalFundInfo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
    ).json(),
  deleteAdditionalFundInfo: async (id) =>
    await (
      await authorizedFetch(`${API_URL}/DeleteAdditionalFundInfo?id=${id}`, {
        method: "POST",
      })
    ).json(),
  deleteLinking: async (cid, rid) =>
    await (
      await authorizedFetch(
        `${API_URL}/DeleteLinking?collectorId=${cid}&retailerId=${rid}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ collectorId: cid, retailerId: rid }),
        }
      )
    ).json(),  
  uploadFile: async (file, name) => {
  const formData = new FormData();
  formData.append("file", file, `${name}.zip`);

  const response = await authorizedFetch(
    `${DOC_URL}/upload?root=CashFlowFiles&folderName=${name}`,
    {
      method: "POST",
      body: formData, // ⚠️ no Content-Type header
    }
  );

  if (!response.ok) {
    throw new Error("File upload failed");
  }

  return true;
},
  downloadFileUrl: async (name) => {
  const response = await authorizedFetch(
    `${DOC_URL}/download?root=CashFlowFiles&folderName=${name}`
  );

  if (!response.ok) {
    throw new Error("File download failed");
  }
  return await response.blob();
}
}
