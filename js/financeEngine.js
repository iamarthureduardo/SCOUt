/* =====================================================================
   EQUIPE SCOUT — MOTOR FINANCEIRO & GOVERNANÇA FIDC (SÃO PAULO FC 2027)
   Regras de Marcelo Portugal Gouvêa, Cícero Souza & Covenants FIDC
   ===================================================================== */
window.FinanceEngine = (function () {
  function formatMoney(brlValue, currency, eurRate, compact) {
    const val = Number(brlValue) || 0;
    const rate = Number(eurRate) || 6.1;
    const isEur = currency === "EUR";
    const converted = isEur ? val / rate : val;
    const symbol = isEur ? "€" : "R$";

    const absVal = Math.abs(converted);
    const sign = converted < 0 ? "-" : "";

    if (compact !== false) {
      if (absVal >= 1000000000) {
        const num = (absVal / 1000000000).toFixed(2).replace(".", ",");
        return `${sign}${symbol} ${num}B`;
      }
      if (absVal >= 1000000) {
        const num = (absVal / 1000000).toFixed(absVal >= 10000000 ? 1 : 2).replace(".", ",");
        return `${sign}${symbol} ${num}M`;
      }
      if (absVal >= 1000) {
        const num = Math.round(absVal / 1000);
        return `${sign}${symbol} ${num} mil`;
      }
    }

    return `${sign}${symbol} ${Math.round(absVal).toLocaleString("pt-BR")}`;
  }

  function formatSalary(brlValue, currency, eurRate) {
    return `${formatMoney(brlValue, currency, eurRate, true)}/mês`;
  }

  function computeClubFinances(club, squad, transactions) {
    const fin = club.finances;
    const txList = Array.isArray(transactions) ? transactions : [];

    const monthlyPayroll = squad.reduce((sum, p) => sum + (Number(p.salaryBRL) || 0), 0);
    const annualPayroll = monthlyPayroll * 12;
    const remainingMonthlyPayroll = fin.monthlyPayrollCap - monthlyPayroll;
    const payrollPct = Math.min(100, Math.round((monthlyPayroll / fin.monthlyPayrollCap) * 100));

    let spentFees = 0;
    let receivedFees = 0;
    txList.forEach((tx) => {
      const amount = Number(tx.amountBRL) || 0;
      if (tx.type === "IN") spentFees += amount;
      if (tx.type === "OUT") receivedFees += amount;
    });

    const netTransferBudget = fin.transferBudget + receivedFees - spentFees;
    const budgetUsedPct = fin.transferBudget + receivedFees > 0
      ? Math.max(0, Math.min(100, Math.round((spentFees / (fin.transferBudget + receivedFees)) * 100)))
      : 0;

    const exceptionPlayers = squad.filter((p) => (Number(p.salaryBRL) || 0) > fin.individualSalaryCap);
    const exceptionCount = exceptionPlayers.length;

    const squadCount = squad.length;
    const avgAge = squadCount > 0
      ? (squad.reduce((sum, p) => sum + (Number(p.age) || 0), 0) / squadCount).toFixed(1)
      : "0.0";

    const byPos = {};
    squad.forEach((p) => {
      byPos[p.pos] = (byPos[p.pos] || 0) + 1;
    });

    const criticalNeeds = [];
    if ((byPos.MEI || 0) < 3) criticalNeeds.push("Meia Armador / Camisa 10 (MEI) — apenas " + (byPos.MEI || 0) + " atleta(s) após saída de Cauly");
    if ((byPos.ZAG || 0) < 5) criticalNeeds.push("Zagueiro (ZAG) — profundidade curta após saída de Tolói");
    if ((byPos.AD || 0) < 2) criticalNeeds.push("Lateral Direito (AD) — apenas " + (byPos.AD || 0) + " atleta(s)");
    if ((byPos.AE || 0) < 2) criticalNeeds.push("Lateral Esquerdo (AE) — apenas " + (byPos.AE || 0) + " atleta(s)");
    if ((byPos.SA || 0) + (byPos.CA || 0) < 5) criticalNeeds.push("Ataque (SA/CA) — poucas opções para 4 competições");

    return {
      monthlyPayroll,
      annualPayroll,
      monthlyPayrollCap: fin.monthlyPayrollCap,
      remainingMonthlyPayroll,
      payrollPct,
      initialTransferBudget: fin.transferBudget,
      spentFees,
      receivedFees,
      netTransferBudget,
      budgetUsedPct,
      exceptionCount,
      exceptionPlayers,
      maxSalaryExceptions: fin.maxSalaryExceptions,
      squadCount,
      minSquadSize: fin.minSquadSize,
      maxSquadSize: fin.maxSquadSize,
      avgAge,
      byPos,
      criticalNeeds
    };
  }

  function evaluateProposal(proposal, club, currentFinances) {
    const fin = club.finances;
    const name = proposal.playerName || "Atleta";
    const age = Number(proposal.age) || 25;
    const pos = proposal.pos || "ZAG";
    const dealType = proposal.dealType || "Compra";
    const feeBRL = Math.max(0, Number(proposal.feeBRL) || 0);
    const bonusBRL = Math.max(0, Number(proposal.signingBonusBRL) || 0);
    const salaryBRL = Math.max(0, Number(proposal.salaryBRL) || 0);
    const contractYears = Math.max(1, Number(proposal.contractYears) || 2);
    const tacticalFit = Number(proposal.tacticalFit) || 78;
    const isStarterRef = Boolean(proposal.isStarterRef);

    const totalUpfront = feeBRL + bonusBRL;
    const totalPackage = totalUpfront + salaryBRL * 12 * contractYears;
    const projectedPayroll = currentFinances.monthlyPayroll + salaryBRL;
    const projectedCash = currentFinances.netTransferBudget - totalUpfront;

    let score = 72;
    const pros = [];
    const alerts = [];
    let hardVeto = false;
    let needsCounter = false;

    // 1. Caixa de transferências + covenants FIDC
    if (totalUpfront > currentFinances.netTransferBudget) {
      hardVeto = true;
      score -= 40;
      alerts.push(`Custo imediato (taxa + luvas) excede o caixa líquido liberado pelo FIDC (${formatMoney(currentFinances.netTransferBudget, "BRL", club.currency.eurRate)}).`);
    } else if (totalUpfront > currentFinances.netTransferBudget * 0.55 && totalUpfront > 0) {
      needsCounter = true;
      score -= 12;
      alerts.push("Consome mais de 55% do caixa restante de transferências em um único jogador.");
    } else if (dealType === "Livre" || dealType === "Pré-Contrato") {
      score += 14;
      pros.push("Modelo livre / pré-contrato protege o caixa e os covenants do FIDC.");
    } else if (dealType === "Empréstimo") {
      score += 12;
      pros.push("Empréstimo reduz risco financeiro no ano de reestruturação (dívida > R$ 1,05 bi).");
    } else {
      pros.push("Taxa de aquisição dentro do envelope aprovado para 2027.");
    }

    // 2. Folha salarial mensal total (teto R$ 14M/mês)
    if (projectedPayroll > fin.monthlyPayrollCap) {
      hardVeto = true;
      score -= 35;
      alerts.push(`Estoura o teto mensal de austeridade da folha (${formatSalary(fin.monthlyPayrollCap, "BRL", club.currency.eurRate)}). Venda ou empreste atletas antes.`);
    } else if (projectedPayroll > fin.monthlyPayrollCap * 0.94) {
      score -= 8;
      alerts.push("Deixa a folha acima de 94% do teto — risco de descumprir meta de corte de gastos em 2027.");
    } else {
      score += 6;
      pros.push(`Folha global segue controlada abaixo do teto de ${formatSalary(fin.monthlyPayrollCap, "BRL", club.currency.eurRate)}.`);
    }

    // 3. Teto salarial individual (R$ 650k padrão / R$ 900k exceção)
    if (salaryBRL > fin.individualSalaryException) {
      hardVeto = true;
      score -= 35;
      alerts.push(`Salário acima do teto absoluto de exceção do São Paulo (${formatSalary(fin.individualSalaryException, "BRL", club.currency.eurRate)}).`);
    } else if (salaryBRL > fin.individualSalaryCap) {
      if (currentFinances.exceptionCount >= fin.maxSalaryExceptions) {
        hardVeto = true;
        score -= 22;
        alerts.push(`Limite de ${fin.maxSalaryExceptions} exceções salariais (> ${formatSalary(fin.individualSalaryCap, "BRL", club.currency.eurRate)}) já atingido (Wendell, Lucas Moura e Calleri). Libere uma vaga antes.`);
      } else if (!isStarterRef) {
        needsCounter = true;
        score -= 14;
        alerts.push(`Acima do teto padrão (${formatSalary(fin.individualSalaryCap, "BRL", club.currency.eurRate)}). Exige justificativa de titular absoluto.`);
      } else {
        score -= 4;
        alerts.push(`Utilizará vaga de exceção salarial (${currentFinances.exceptionCount + 1}/${fin.maxSalaryExceptions}).`);
      }
    } else {
      score += 10;
      pros.push(`Salário respeita o teto padrão individual (${formatSalary(fin.individualSalaryCap, "BRL", club.currency.eurRate)}).`);
    }

    // 4. Política de idade x tempo de contrato
    if (age >= 31 && contractYears > fin.maxContractYearsOver31) {
      needsCounter = true;
      score -= 18;
      alerts.push(`Política FIDC: atletas com 31+ anos não recebem contrato superior a ${fin.maxContractYearsOver31} anos (evitar passivo trabalhista futuro).`);
    } else if (age <= 24) {
      score += 12;
      pros.push(`Atleta sub-25 (${age} anos): ativo com potencial de revenda em Euro para abater a dívida.`);
    } else if (age <= 29) {
      score += 6;
      pros.push(`Idade de auge competitivo (${age} anos) para desempenho imediato no MorumBIS.`);
    } else if (age >= 34) {
      score -= 10;
      alerts.push(`Atleta veterano (${age} anos): atenção à intensidade pós-perda e baixo retorno de revenda.`);
    }

    // 5. Tamanho do elenco
    if (currentFinances.squadCount >= fin.maxSquadSize) {
      needsCounter = true;
      score -= 15;
      alerts.push(`Elenco já atingiu ${fin.maxSquadSize} jogadores. Libere espaço na folha (ou empreste) antes de fechar.`);
    } else if (currentFinances.squadCount < fin.minSquadSize) {
      score += 5;
      pros.push(`Ajuda a manter elenco competitivo (${fin.minSquadSize}–${fin.maxSquadSize} atletas) para 4 competições.`);
    }

    // 6. Prioridade de carência real do SPFC 2027
    if (pos === "MEI" && (currentFinances.byPos.MEI || 0) < 3) {
      score += 8;
      pros.push("Ataca a carência prioritária na armação após o retorno de Cauly ao Bahia.");
    } else if (pos === "ZAG" && tacticalFit >= 84) {
      score += 6;
      pros.push("Reforça o sistema defensivo após a saída de Rafael Tolói.");
    } else if (pos === "SA" && age <= 26) {
      score += 4;
      pros.push("Adiciona juventude e 1x1 pelos lados no MorumBIS.");
    }

    // 7. Aderência tática (Posse Organizada & Intensidade)
    if (tacticalFit >= 86) {
      score += 8;
      pros.push(`Excelente aderência ao DNA de Posse & Intensidade (${tacticalFit}%).`);
    } else if (tacticalFit < 75) {
      score -= 12;
      alerts.push(`Baixa aderência ao modelo de Posse & Intensidade (${tacticalFit}%).`);
    }

    score = Math.max(5, Math.min(99, Math.round(score)));

    let status = "APROVADO";
    if (hardVeto || score < 48) {
      status = "VETADO";
    } else if (needsCounter || score < 72) {
      status = "CONTRAPROPOSTA";
    }

    const suggestedFee = Math.max(0, Math.min(feeBRL, Math.round(currentFinances.netTransferBudget * 0.42 / 100000) * 100000));
    const suggestedSalary = Math.min(
      salaryBRL,
      isStarterRef && currentFinances.exceptionCount < fin.maxSalaryExceptions
        ? fin.individualSalaryException
        : fin.individualSalaryCap
    );
    const suggestedYears = age >= 31 ? Math.min(contractYears, fin.maxContractYearsOver31) : contractYears;
    const suggestedBonus = Math.min(bonusBRL, Math.max(0, currentFinances.netTransferBudget - suggestedFee));

    const counterOffer = status === "APROVADO"
      ? null
      : {
          dealType: totalUpfront > currentFinances.netTransferBudget ? "Empréstimo" : dealType,
          feeBRL: totalUpfront > currentFinances.netTransferBudget ? Math.round(currentFinances.netTransferBudget * 0.2 / 100000) * 100000 : suggestedFee,
          signingBonusBRL: suggestedBonus,
          salaryBRL: suggestedSalary,
          contractYears: suggestedYears
        };

    let presidentQuote = "";
    let executiveQuote = "";

    if (status === "APROVADO") {
      presidentQuote = `"Aprovado dentro da nossa responsabilidade fiscal. Com a dívida acima de R$ 1 bilhão, toda contratação como ${name} precisa respeitar o FIDC e fortalecer o São Paulo sem hipotecar o futuro."`;
      executiveQuote = `"Operação cirúrgica. Encaixe tático aprovado no CIFUT, dentro do teto salarial e preservando espaço para nossas crias de Cotia."`;
    } else if (status === "CONTRAPROPOSTA") {
      presidentQuote = `"O atleta agrada, mas cancelamos até festa de posse para dar exemplo de austeridade. Só fechamos se os números respeitarem nosso orçamento."`;
      executiveQuote = `"Sugiro reestruturar: teto de ${formatSalary(suggestedSalary, "BRL", club.currency.eurRate)}, prazo máximo de ${suggestedYears} ano(s) e desembolso inicial menor para proteger o caixa."`;
    } else {
      presidentQuote = `"Vetado pelo Comitê e pelos covenants do FIDC. Não vamos repetir os déficits de 2026 nem inflar a folha acima da nossa capacidade de pagamento."`;
      executiveQuote = `"Fora do envelope financeiro atual. Recomendo vender/liberar salários antes, ou buscar empréstimo, fim de contrato ou solução Made in Cotia."`;
    }

    return {
      status,
      score,
      totalUpfront,
      totalPackage,
      projectedPayroll,
      projectedCash,
      pros,
      alerts,
      counterOffer,
      presidentQuote,
      executiveQuote,
      // Aliases de compatibilidade
      genilsonQuote: presidentQuote,
      montemorQuote: executiveQuote
    };
  }

  return {
    formatMoney,
    formatSalary,
    computeClubFinances,
    evaluateProposal
  };
})();
