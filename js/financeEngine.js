/* =====================================================================
   EQUIPE SCOUT — MOTOR FINANCEIRO & GOVERNANÇA SAF
   Regras reais de Genilson da Rocha Santos & Edgard Montemor (2027)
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
    if ((byPos.AD || 0) < 2) criticalNeeds.push("Ala/Lateral Direito (AD) — apenas " + (byPos.AD || 0) + " atleta(s) no elenco");
    if ((byPos.AE || 0) < 2) criticalNeeds.push("Ala/Lateral Esquerdo (AE) — apenas " + (byPos.AE || 0) + " atleta(s)");
    if ((byPos.ZAG || 0) < 5) criticalNeeds.push("Zagueiros (ZAG) — mínimo ideal de 5 para linha de 3");
    if ((byPos.VOL || 0) < 4) criticalNeeds.push("Volantes (VOL) — profundidade curta para bloco reativo");
    if ((byPos.CA || 0) + (byPos.SA || 0) < 5) criticalNeeds.push("Ataque (SA/CA) — poucas opções de rotação");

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

    // 1. Orçamento de transferências + luvas
    if (totalUpfront > currentFinances.netTransferBudget) {
      hardVeto = true;
      score -= 40;
      alerts.push(`Custo imediato (taxa + luvas) excede o caixa líquido disponível de ${formatMoney(currentFinances.netTransferBudget, "BRL", club.currency.eurRate)}.`);
    } else if (totalUpfront > currentFinances.netTransferBudget * 0.5 && totalUpfront > 0) {
      needsCounter = true;
      score -= 12;
      alerts.push(`Consome mais de 50% do caixa restante de transferências em um único atleta.`);
    } else if (dealType === "Livre" || dealType === "Pré-Contrato") {
      score += 14;
      pros.push("Modelo livre / pré-contrato preserva o caixa de transferências da SAF.");
    } else if (dealType === "Empréstimo") {
      score += 12;
      pros.push("Empréstimo reduz risco patrimonial em ano de estreia na Série A.");
    } else {
      pros.push("Taxa de aquisição dentro do caixa planejado para 2027.");
    }

    // 2. Folha salarial mensal total
    if (projectedPayroll > fin.monthlyPayrollCap) {
      hardVeto = true;
      score -= 35;
      alerts.push(`Estoura o teto mensal da folha do futebol (${formatSalary(fin.monthlyPayrollCap, "BRL", club.currency.eurRate)}).`);
    } else if (projectedPayroll > fin.monthlyPayrollCap * 0.94) {
      score -= 8;
      alerts.push("Deixa a folha muito próxima do limite (margem menor que 6% para a janela do meio do ano).");
    } else {
      score += 6;
      pros.push("Folha salarial global segue controlada abaixo do teto de R$ 3,8M/mês.");
    }

    // 3. Teto salarial individual
    if (salaryBRL > fin.individualSalaryException) {
      hardVeto = true;
      score -= 35;
      alerts.push(`Salário acima do teto absoluto de exceção da SAF (${formatSalary(fin.individualSalaryException, "BRL", club.currency.eurRate)}).`);
    } else if (salaryBRL > fin.individualSalaryCap) {
      if (currentFinances.exceptionCount >= fin.maxSalaryExceptions) {
        hardVeto = true;
        score -= 22;
        alerts.push(`Limite de ${fin.maxSalaryExceptions} exceções salariais (> R$ 180k/mês) já atingido no elenco.`);
      } else if (!isStarterRef) {
        needsCounter = true;
        score -= 14;
        alerts.push(`Acima do teto padrão (${formatSalary(fin.individualSalaryCap, "BRL", club.currency.eurRate)}). Exige justificativa de titular indiscutível.`);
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
      alerts.push(`Política SAF: atletas com 31+ anos não recebem contrato superior a ${fin.maxContractYearsOver31} anos (risco de passivo em caso de queda).`);
    } else if (age <= 24) {
      score += 12;
      pros.push(`Atleta sub-25 (${age} anos): ativo com alto potencial de revenda para o projeto SAF.`);
    } else if (age <= 29) {
      score += 6;
      pros.push(`Idade de auge competitivo (${age} anos) para entrega imediata na Série A.`);
    } else if (age >= 34) {
      score -= 10;
      alerts.push(`Atleta veterano (${age} anos): atenção à intensidade física no 3-5-2 e baixo valor de revenda.`);
    }

    // 5. Tamanho do elenco
    if (currentFinances.squadCount >= fin.maxSquadSize) {
      needsCounter = true;
      score -= 15;
      alerts.push(`Elenco já atingiu o limite máximo de ${fin.maxSquadSize} jogadores. Libere ou empreste alguém antes.`);
    } else if (currentFinances.squadCount < fin.minSquadSize) {
      score += 5;
      pros.push(`Ajuda a atingir a meta da diretoria de ${fin.minSquadSize}–${fin.maxSquadSize} atletas para suportar Paulistão + Série A.`);
    }

    // 6. Prioridade de carência real do elenco
    if (pos === "AD" && (currentFinances.byPos.AD || 0) < 2) {
      score += 10;
      pros.push("Preenche a carência crítica #1 do elenco (Ala/Lateral Direito).");
    } else if (pos === "ZAG" && tacticalFit >= 84) {
      score += 4;
      pros.push("Fortalece a profundidade da linha de 3 zagueiros.");
    }

    // 7. Aderência tática
    if (tacticalFit >= 86) {
      score += 8;
      pros.push(`Excelente encaixe no DNA Reativo (${tacticalFit}% de aderência).`);
    } else if (tacticalFit < 75) {
      score -= 12;
      alerts.push(`Baixa aderência ao modelo reativo (${tacticalFit}%). Pode sobrar intensidade defensiva.`);
    }

    score = Math.max(5, Math.min(99, Math.round(score)));

    let status = "APROVADO";
    if (hardVeto || score < 48) {
      status = "VETADO";
    } else if (needsCounter || score < 72) {
      status = "CONTRAPROPOSTA";
    }

    // Sugestão automática de contraproposta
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

    // Falas realistas de Genilson da Rocha Santos & Edgard Montemor
    let genilsonQuote = "";
    let montemorQuote = "";

    if (status === "APROVADO") {
      genilsonQuote = `"Operação responsável. O salto de receita da Série A não pode cegar o Novorizontino — essa proposta por ${name} mantém o caixa protegido e o CT Gino de Biasi como prioridade."`;
      montemorQuote = `"Dentro da nossa cartilha. Encaixe técnico validado pelo CIFUT e compromisso financeiro saudável para a temporada inteira."`;
    } else if (status === "CONTRAPROPOSTA") {
      genilsonQuote = `"O atleta tem mérito esportivo, professor, mas não vamos estourar nosso modelo por pressa. Se ajustar valores ou prazo, voltamos à mesa com segurança."`;
      montemorQuote = `"Recomendo reestruturar: teto de ${formatSalary(suggestedSalary, "BRL", club.currency.eurRate)}, prazo máximo de ${suggestedYears} ano(s) e menor desembolso inicial para manter fôlego em julho."`;
    } else {
      genilsonQuote = `"Não posso autorizar. O erro clássico de quem sobe para a Série A é inflar a folha e comprometer o clube em caso de oscilação. Nossa governança SAF exige dizer não aqui."`;
      montemorQuote = `"Fora do envelope financeiro ou da regra de elenco atual. Sugiro buscar empréstimo, mercado livre ou opções mais jovens no radar Brasil/Mercosul com custo-benefício real."`;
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
      genilsonQuote,
      montemorQuote
    };
  }

  return {
    formatMoney,
    formatSalary,
    computeClubFinances,
    evaluateProposal
  };
})();
