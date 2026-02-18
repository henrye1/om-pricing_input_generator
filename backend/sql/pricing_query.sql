-- ============================================================
-- PRICING TOOL UPLOAD - MICRO LOANS (GROUPED)
-- Query body: DECLARE block is prepended by the application
-- ============================================================

WITH [DYNAMIC_CAP] AS (
    SELECT CONCAT('ACC_', [loanreference]) AS [AccountKey],
        CASE
            WHEN [arrearscategory] <= 0  THEN 0.4292
            WHEN [arrearscategory] <= 1  THEN 0.5406
            WHEN [arrearscategory] <= 2  THEN 0.7029
            ELSE 1
        END AS [Capitalisation_Rate_Scalar]
    FROM [Old_Mutual_Bank_2025].[dbo].[data]
    WHERE [date] = @ReportDate
),

[LOAN_TAGGED] AS (
    SELECT
         A.[loanreference]
        ,A.[date]
        ,A.[lgd]
        ,B.[closing_balance]
        ,B.[stage]
        ,B.[arrearscategory]
        ,B.[remainingterm]
        ,B.[interest_rate]
        ,C.[Capitalisation_Rate_Scalar]

        ,CASE
            WHEN B.[arrearscategory] <= 0      THEN 'RW01'
            WHEN B.[arrearscategory] <= 1      THEN 'RW02'
            WHEN B.[arrearscategory] <= 2      THEN 'RW03'
            ELSE 'RW01'
         END AS [RISK_GRADE]

        -- Monthly maturity bucket based on remaining term
        ,CONCAT('M', RIGHT('00' + CAST(IIF(ISNULL(B.[remainingterm], 6) <= 0, @DefaultTerm, ISNULL(B.[remainingterm], @DefaultTerm)) AS VARCHAR), 3))
         AS [MATURITY_BUCKET]

        ,IIF(ISNULL(B.[remainingterm], @DefaultTerm) <= 0, @DefaultTerm, ISNULL(B.[remainingterm], @DefaultTerm)) AS [EFF_REMAINING_TERM]
        ,IIF(B.[closing_balance] < 0, 0, B.[closing_balance]) AS [EFF_BALANCE]
        ,IIF(ISNULL(B.[interest_rate]/ 100, @DefaultIntRate)  <= 0, @DefaultIntRate, ISNULL(B.[interest_rate] / 100, @DefaultIntRate)) AS [EFF_INT_RATE]

    FROM [Old_Mutual_Bank_2025].[dbo].[impairment_cleaned] A
    INNER JOIN [Old_Mutual_Bank_2025].[dbo].[data] B
        ON A.[loanreference] = B.[loanreference] AND A.[date] = B.[date]
    LEFT JOIN [DYNAMIC_CAP] C
        ON CONCAT('ACC_', A.[loanreference]) = C.[AccountKey]
    WHERE A.[date] = @ReportDate
      AND ISNULL(B.[arrearscategory], 0) <= 2
      AND ISNULL(B.[stage], 0) <> 3
      AND B.[closing_balance] > 0
),

[GROUPED] AS (
    SELECT
         [RISK_GRADE]
        ,[MATURITY_BUCKET]
        ,[EFF_REMAINING_TERM]
        ,CAST(DATEADD(M, [EFF_REMAINING_TERM], @ReportDate ) AS DATE)      AS [MATURITY_DATE]
        ,COUNT(*)                                                          AS [LOAN_COUNT]
        ,SUM([EFF_BALANCE])                                                AS [TOTAL_BALANCE]
        ,AVG(ISNULL(@LGD, @DefaultLGD))                                    AS [AVG_LGD]

        ,CASE
            WHEN SUM([EFF_BALANCE]) > 0
            THEN SUM([EFF_INT_RATE] * [EFF_BALANCE]) / SUM([EFF_BALANCE])
            ELSE @DefaultIntRate
         END                                                               AS [WA_INT_RATE]

        ,CASE
            WHEN SUM([EFF_BALANCE]) > 0
            THEN SUM(ISNULL([Capitalisation_Rate_Scalar], 1) * [EFF_BALANCE]) / SUM([EFF_BALANCE])
            ELSE 1
         END                                                               AS [WA_CAP_SCALAR]

    FROM [LOAN_TAGGED]
    GROUP BY [RISK_GRADE], [MATURITY_BUCKET], [EFF_REMAINING_TERM]
)

SELECT
     ROW_NUMBER() OVER (ORDER BY G.[RISK_GRADE], G.[MATURITY_BUCKET])       AS [Primary Key]
    ,@GroupName                                                             AS [Group]
    ,CONCAT('GRP_', G.[RISK_GRADE], '_', G.[MATURITY_BUCKET])              AS [Obligor Key]
    ,@ProductDesc                                                           AS [Description]
    ,CONCAT('POOL_', G.[RISK_GRADE], '_', G.[MATURITY_BUCKET])             AS [Account Number]
    ,G.[RISK_GRADE]                                                         AS [Borrower Rating]
    ,CAST(G.[AVG_LGD] AS DECIMAL(18,5))                                    AS [Borrower LGD %]
    ,G.[TOTAL_BALANCE]                                                      AS [Facility Amount]
    ,'Rand'                                                                 AS [Settlement Currency]
    ,CAST(DATEADD(M, G.[EFF_REMAINING_TERM], @ReportDate ) AS DATE)        AS [Maturity Date]
    ,'SENIOR_UNSECURED'                                                     AS [Debt Ranking]
    ,0                                                                      AS [Credit Conversion Factor]
    ,'FIXED_PAYMENT'                                                        AS [Payment Type]
    ,'MONTHLY'                                                              AS [Payment Frequency]
    ,DATEADD(M, 1, '2025-12-31')                                           AS [1st Payment Date]
    ,'MONTHLY'                                                              AS [Interest Frequency]
    ,CAST(G.[WA_INT_RATE] AS DECIMAL(18,5))                                AS [Interest Rate %]
    ,0                                                                      AS [Residual Value]
    ,0                                                                      AS [Guarantee Fee]
    ,'NONE'                                                                 AS [Initiation Fee Basis]
    ,''                                                                     AS [Initiation Fee]
    ,'NONE'                                                                 AS [Recurring Fee Basis]
    ,''                                                                     AS [Recurring Fee]
    ,''                                                                     AS [Recurring Fee 1st Payment Date]
    ,''                                                                     AS [Recurring Fee Frequency]
    ,'FIXED'                                                                AS [Drawdown Fee Basis]
    ,0                                                                      AS [Drawdown Fee]
    ,ISNULL(R.[FixedRatePct],@FundingRateFallback) + @FundingRateSpread     AS [Funding Rate %]
    ,'MONTHLY'                                                              AS [Funding Rate Frequency]
    ,CAST(@CapBaseRate * G.[WA_CAP_SCALAR] AS DECIMAL(18,5))               AS [Capitalisation Rate %]
    ,@HurdleRate                                                            AS [Hurdle Rate %]
    ,@TaxRate                                                               AS [Tax Rate %]
    ,@LiquidityPremium                                                      AS [Liquidity Premium %]
    ,'EXPOSURE'                                                             AS [Operating Cost Basis]
    ,@OperatingCostPct                                                      AS [Operating Cost %]

    -- Disbursements
    ,ROW_NUMBER() OVER (ORDER BY G.[RISK_GRADE], G.[MATURITY_BUCKET])      AS [Disbursement Primary Key]
    ,@ReportDate                                                           AS [Disbursement Date]
    ,G.[TOTAL_BALANCE]                                                     AS [Disbursement Amount]
    ,0                                                                     AS [Accrued Interest Amount]

    -- Security
    ,ROW_NUMBER() OVER (ORDER BY G.[RISK_GRADE], G.[MATURITY_BUCKET])      AS [Security Primary Key]
    ,''                                                                     AS [Collateral type]
    ,''                                                                     AS [Pledge End Date]
    ,''                                                                     AS [Market Value]
    ,''                                                                     AS [Recovery Rate]
    ,''                                                                     AS [depreciation Rate]

    -- Audit columns
    ,G.[LOAN_COUNT]                                                         AS [Loans_In_Group]
    ,G.[EFF_REMAINING_TERM]                                                 AS [Remaining_Term_Months]

FROM [GROUPED] G

LEFT JOIN [Old_Mutual_Bank_2025].[dbo].[SUITE UPLOAD par_results_daily_rates_dfs_from_refinitiv] R
    ON R.[Date] = G.[MATURITY_DATE]

ORDER BY G.[RISK_GRADE], G.[MATURITY_BUCKET]
