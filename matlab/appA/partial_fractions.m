% Partial fraction expansions with the Symbolic Math Toolbox.
% ME 3017, Appendix A.
syms s
F1 = (s + 3) / ((s + 1)^2 * (s + 2));
F2 = 1 / (s * (s^2 + 1));
disp(partfrac(F1, s))
disp(partfrac(F2, s))
